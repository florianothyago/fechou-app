export const normalizePhone=(phone:string|null|undefined)=>(phone??'').replace(/\D/g,'')
export function brazilPhone(phone:string|null|undefined):string|null{
 const digits=normalizePhone(phone);const national=digits.startsWith('55')&&digits.length>=12?digits.slice(2):digits
 if(!/^[1-9][0-9][2-9][0-9]{7,8}$/.test(national))return null
 return '55'+national
}
