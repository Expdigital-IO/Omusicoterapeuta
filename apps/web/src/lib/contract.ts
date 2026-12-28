// Codigo que permite ver e cancelar um atendimento mensal sem ter conta. Vem no link do e-mail (/contrato#codigo)
// ou da propria compra, e fica so nesta aba do navegador.
const KEY = "omt-contrato";
const read = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };

export const contractToken = {
  read,
  save(token: string) { try { sessionStorage.setItem(KEY, token); } catch { /* sem storage: o link do e-mail resolve */ } },
  clear() { try { sessionStorage.removeItem(KEY); } catch { /* */ } },
  isFor: (orderId: string) => read()?.startsWith(`${orderId}.`) ?? false,
};
