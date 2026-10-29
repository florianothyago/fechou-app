import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
export async function financialFixture() {
  const salon = await db.salon.create({data:{nome:'Test salon',slug:`wave-${randomUUID()}`}})
  const manager = await db.usuario.create({data:{salonId:salon.id,email:`manager-${randomUUID()}@example.test`,nome:'Test manager',senha:'fixture-only-password',papel:'gestor'}})
  const profissional=await db.profissional.create({data:{salonId:salon.id,nome:'Executor'}})
  const parceiro=await db.profissional.create({data:{salonId:salon.id,nome:'Partner'}})
  const assistente=await db.profissional.create({data:{salonId:salon.id,nome:'Assistant'}})
  const cliente=await db.cliente.create({data:{salonId:salon.id,nome:'Test client',telefone:'00000000000'}})
  const servico=await db.servico.create({data:{salonId:salon.id,nome:'Service',precoBase:200,duracaoMinutos:60}})
  await db.reguaComissao.create({data:{servicoId:servico.id,nome:'Padrão',percentualA:30,percentualB:20,percentualC:50}})
  const agendamento=await db.agendamento.create({data:{salonId:salon.id,profissionalId:profissional.id,clienteId:cliente.id,servicoId:servico.id,dataHora:new Date('2026-10-31T23:30:00Z')}})
  const ctx={salonId:salon.id,userId:manager.id,role:'gestor' as const,profissionalId:null}
  return {salon,manager,profissional,parceiro,assistente,cliente,servico,agendamento,ctx}
}
export async function professionalActorFixture(salonId:string,profissionalId:string) {
  const user=await db.usuario.create({data:{salonId,email:`professional-${randomUUID()}@example.test`,nome:'Test professional',senha:'fixture-only-password',profissionalId,papel:'profissional'}})
  return {user,ctx:{salonId,userId:user.id,role:'profissional' as const,profissionalId}}
}
export async function cleanupSalon(salonId:string){
  await db.conversaRobo.deleteMany({where:{salonId}});await db.usoMensagemMensal.deleteMany({where:{salonId}});await db.integracaoSalao.deleteMany({where:{salonId}})
  await db.modeloMensagem.deleteMany({where:{salonId}})
  await db.ajusteCaixa.deleteMany({where:{salonId}});await db.fechamentoCaixaForma.deleteMany({where:{salonId}});await db.despesa.deleteMany({where:{salonId}});await db.despesaRecorrente.deleteMany({where:{salonId}});await db.regraRepasse.deleteMany({where:{salonId}})
  await db.clienteAnotacaoTecnica.deleteMany({where:{salonId}});await db.notificacaoEquipe.deleteMany({where:{salonId}})
  await db.listaEspera.deleteMany({where:{salonId}});await db.linkPessoalCliente.deleteMany({where:{salonId}});await db.verificacaoTelefone.deleteMany({where:{salonId}});await db.clienteCuidado.deleteMany({where:{salonId}})
  await db.escalaProfissional.deleteMany({where:{salonId}});await db.profissionalServico.deleteMany({where:{salonId}});await db.servicoFoto.deleteMany({where:{salonId}})
  await db.outboxConsumption.deleteMany({where:{salonId}})
  await db.mensagemDisparo.deleteMany({where:{salonId}});await db.campanhaComunicacao.deleteMany({where:{salonId}})
  await db.domainEventOutbox.deleteMany({where:{salonId}});await db.idempotentOperation.deleteMany({where:{salonId}})
  await db.fechamentoCaixa.deleteMany({where:{salonId}})
  await db.comissaoBeneficiario.deleteMany({where:{comissao:{agendamento:{salonId}}}})
  await db.comissao.deleteMany({where:{agendamento:{salonId}}});await db.pagamento.deleteMany({where:{agendamento:{salonId}}})
  await db.ledger.deleteMany({where:{salonId,estornoDeId:{not:null}}});await db.ledger.deleteMany({where:{salonId}})
  await db.agendamentoAdicional.deleteMany({where:{agendamento:{salonId}}});await db.agendamento.deleteMany({where:{salonId}})
  await db.reguaComissao.deleteMany({where:{servico:{salonId}}});await db.servicoAdicional.deleteMany({where:{servico:{salonId}}});await db.servico.deleteMany({where:{salonId}})
  await db.reguaComissaoAdicional.deleteMany({where:{adicional:{salonId}}});await db.adicional.deleteMany({where:{salonId}})
  await db.saldoProfissional.deleteMany({where:{salonId}});await db.usuario.deleteMany({where:{salonId}})
  await db.configuracaoHistorico.deleteMany({where:{salonId}});await db.feriado.deleteMany({where:{salonId}});await db.horarioFuncionamento.deleteMany({where:{salonId}})
  await db.profissional.deleteMany({where:{salonId}});await db.cliente.deleteMany({where:{salonId}});await db.salon.delete({where:{id:salonId}})
}
