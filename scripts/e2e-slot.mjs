export function testSlot(value = process.env.FECHOU_TEST_SLOT) {
  if (value !== undefined && !/^[0-9]$/.test(value)) throw new Error('FECHOU_TEST_SLOT deve ser um inteiro de 0 a 9.')
  const slot = Number(value ?? 0)
  return {
    slot,
    project: slot ? `fechou-e2e-slot-${slot}` : 'fechou-e2e-20261020',
    volume: slot ? `fechou_e2e_slot_${slot}_data` : 'fechou_e2e_20261020_data',
    port: slot ? 55440 + slot : 55435,
    appPort: slot ? 3110 + slot : 3101,
  }
}
