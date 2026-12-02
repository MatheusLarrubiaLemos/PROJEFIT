import { Redirect } from 'expo-router';

/**
 * Rota-âncora do botão central da barra de abas: a barra precisa de uma tela para desenhar o
 * botão, mas o botão abre /scanner diretamente. Quem chegar aqui por URL volta para Hoje
 * (o link direto do scanner é /scanner).
 */
export default function ScanTabAnchor() {
  return <Redirect href="/" />;
}
