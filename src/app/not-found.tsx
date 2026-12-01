import { TelaDeAviso } from '@/features/shared/feedback/tela-de-aviso'
// Também é usada fora dos layouts das áreas, onde ninguém mais carrega os estilos.
import './globals.css'

export default function NaoEncontrada() {
  return <TelaDeAviso titulo="Página não encontrada" texto="Confira o endereço ou volte ao início." />
}
