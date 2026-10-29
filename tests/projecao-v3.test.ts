import { describe, expect, it } from 'vitest'
import { projetarPara } from '@/modules/identidade/application/projetar-para'

describe('projeção por papel', () => {
 const dado={comissao:42,saldo:100,divisao:{salao:20},saldoSalao:200,parteSalao:20,totalGasto:500,caixa:10,aluguelMensal:100,beneficiarios:[{profissionalId:'p1',comissao:42},{profissionalId:'p2',comissao:30}]}
 it('profissional vê a própria comissão, saldo e beneficiário, sem divisão do salão ou terceiros', () => {
  const r=projetarPara('profissional',dado,{profissionalId:'p1'})
  expect(r.comissao).toBe(42)
  expect(r.saldo).toBe(100)
  expect(r.beneficiarios).toEqual([{profissionalId:'p1',comissao:42}])
  for(const k of ['divisao','saldoSalao','parteSalao','totalGasto','caixa','aluguelMensal']) expect(r).not.toHaveProperty(k)
 })
 it('sem identidade do profissional não expõe beneficiários', () => {
  expect(projetarPara('profissional',dado).beneficiarios).toEqual([])
 })
 it('recepcionista não vê comissão, saldo, caixa, total gasto ou beneficiários', () => {
  const r=projetarPara('recepcionista',dado)
  for(const k of ['comissao','saldo','divisao','saldoSalao','parteSalao','totalGasto','caixa','aluguelMensal','beneficiarios']) expect(r).not.toHaveProperty(k)
 })
})
