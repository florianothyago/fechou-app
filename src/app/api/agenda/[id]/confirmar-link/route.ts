import { confirmarReserva } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { bookingActor, bearerToken } from '@/shared/http/public-booking'
import { requestOperationId } from '@/shared/http/operation-id'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const actor = await bookingActor(bearerToken(req), id)
    return Response.json(await confirmarReserva(actor, id, requestOperationId(req)), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    return errorToHttpResponse(error)
  }
}
