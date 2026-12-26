import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { randomUUID } from "node:crypto";

const app=express();
const PORT=Number(process.env.PORT||3000);
const origin=process.env.ALLOWED_ORIGIN||"";
const required=["ANGEL_API_KEY","ANGEL_CLIENT_CODE","CLIENT_LOCAL_IP","CLIENT_PUBLIC_IP","MAC_ADDRESS"];
app.use(helmet());
app.use(cors({origin:(requestOrigin,callback)=>{
  if(!requestOrigin||!origin||requestOrigin===origin)return callback(null,true);
  return callback(new Error("Origin not allowed"));
}}));
app.use(express.json({limit:"32kb"}));

const sessions=new Map();
const attempts=new Map();
const API="https://apiconnect.angelone.in";
const configHeaders=()=>({
  "Content-Type":"application/json","Accept":"application/json",
  "X-UserType":"USER","X-SourceID":"WEB",
  "X-ClientLocalIP":process.env.CLIENT_LOCAL_IP,
  "X-ClientPublicIP":process.env.CLIENT_PUBLIC_IP,
  "X-MACAddress":process.env.MAC_ADDRESS,
  "X-PrivateKey":process.env.ANGEL_API_KEY
});
const configured=()=>required.every(k=>String(process.env[k]||"").trim());
const fail=(res,status,message)=>res.status(status).json({ok:false,error:message});
function rateLimit(key,max=5,windowMs=60000){
  const now=Date.now(),old=(attempts.get(key)||[]).filter(t=>now-t<windowMs);
  if(old.length>=max){attempts.set(key,old);return false;}
  old.push(now);attempts.set(key,old);return true;
}
app.get("/health",(req,res)=>res.json({ok:true,service:"stock-intelligence-api",broker:"Angel One SmartAPI",credentialsConfigured:configured(),tradingEnabled:false}));

// Personal-account session only. PIN and current TOTP are forwarded once and never stored.
app.post("/api/angel/login",async(req,res)=>{
  if(!configured())return fail(res,503,"Backend is not configured. Set the required Angel One environment variables in your hosting provider.");
  const ip=req.ip||"unknown";
  if(!rateLimit("login:"+ip,5,60000))return fail(res,429,"Too many login attempts. Wait one minute.");
  const {pin,totp}=req.body||{};
  if(typeof pin!=="string"||!pin||typeof totp!=="string"||!/^\d{6}$/.test(totp))return fail(res,400,"Enter your Angel One PIN and current 6-digit authenticator TOTP.");
  try{
    const response=await fetch(API+"/rest/auth/angelbroking/user/v1/loginByPassword",{
      method:"POST",headers:configHeaders(),
      body:JSON.stringify({clientcode:process.env.ANGEL_CLIENT_CODE,password:pin,totp})
    });
    const body=await response.json();
    if(!response.ok||body.status!==true||!body.data?.jwtToken)return fail(res,401,body.message||"Angel One login failed. Check SmartAPI app status and credentials.");
    const sessionId=randomUUID();
    sessions.set(sessionId,{jwtToken:body.data.jwtToken,refreshToken:body.data.refreshToken,feedToken:body.data.feedToken,createdAt:Date.now()});
    return res.json({ok:true,sessionId,message:"Angel One session created. Session is held in backend memory and expires when the service restarts or the broker session expires."});
  }catch(e){return fail(res,502,"Could not reach Angel One SmartAPI. Try again later.");}
});

app.post("/api/angel/candles",async(req,res)=>{
  const {sessionId,exchange,symboltoken,interval,fromdate,todate}=req.body||{};
  const session=sessions.get(sessionId);
  if(!session)return fail(res,401,"Broker session missing or expired. Log in again.");
  if(!rateLimit("candles:"+sessionId,1,1000))return fail(res,429,"Please wait before requesting another historical candle batch.");
  const allowedExchanges=["NSE","BSE"];
  const allowedIntervals=["ONE_MINUTE","THREE_MINUTE","FIVE_MINUTE","TEN_MINUTE","FIFTEEN_MINUTE","THIRTY_MINUTE","ONE_HOUR","ONE_DAY"];
  const validDate=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s);
  if(!allowedExchanges.includes(exchange)||typeof symboltoken!=="string"||!/^\d+$/.test(symboltoken)||!allowedIntervals.includes(interval)||!validDate(fromdate)||!validDate(todate))return fail(res,400,"Invalid request. Provide NSE/BSE, numeric instrument token, supported interval, and dates in YYYY-MM-DD HH:mm format.");
  if(new Date(fromdate.replace(" ","T")+":00Z")>=new Date(todate.replace(" ","T")+":00Z"))return fail(res,400,"Start date must be before end date.");
  try{
    const response=await fetch(API+"/rest/secure/angelbroking/historical/v1/getCandleData",{
      method:"POST",
      headers:{...configHeaders(),Authorization:"Bearer "+session.jwtToken},
      body:JSON.stringify({exchange,symboltoken,interval,fromdate,todate})
    });
    const body=await response.json();
    if(!response.ok||body.status!==true)return fail(res,response.status||502,body.message||"Angel One historical candle request failed.");
    return res.json({ok:true,source:"Angel One SmartAPI",exchange,symboltoken,interval,candles:body.data||[],count:Array.isArray(body.data)?body.data.length:0,fetchedAt:new Date().toISOString()});
  }catch(e){return fail(res,502,"Could not retrieve historical candles from Angel One.");}
});

// Research-only API. No order placement, modification or cancellation routes are implemented.
app.listen(PORT,()=>console.log("Stock Intelligence API listening on port "+PORT));
