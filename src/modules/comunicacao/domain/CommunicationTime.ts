import { instantToCivilDateTime,toInstant,toIanaTimeZone } from '@/shared/civil-time'
export function communicationCivil(now:Date,zone?:string|null){return zone?new Date(instantToCivilDateTime(toInstant(now),toIanaTimeZone(zone)).slice(0,19)+'Z'):now}
