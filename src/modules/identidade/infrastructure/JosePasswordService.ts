import {hashPassword,verifyPassword,signToken,signInviteToken,verifyInviteToken} from '@/lib/auth'
export const identityCrypto={hash:(p:string)=>hashPassword(p),verify:(p:string,h:string)=>verifyPassword(p,h),signSession:(p:Parameters<typeof signToken>[0])=>signToken(p),signInvite:(p:Parameters<typeof signInviteToken>[0])=>signInviteToken(p),verifyInvite:(t:string)=>verifyInviteToken(t)}
