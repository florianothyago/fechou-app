import {NextResponse} from 'next/server'
export function sessionResponse(result:{body:unknown;sessionToken:string},status=200){
 const response=NextResponse.json(result.body,{status})
 response.cookies.set('fechou-session',result.sessionToken,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:604800,path:'/'})
 return response
}
