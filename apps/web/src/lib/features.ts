/**
 * Aulas online por assinatura (planos, aula gratis, area de aulas e as telas do painel ligadas a isso).
 * Desligadas desde 28/12/2026: o site vende os atendimentos do Guilherme. O codigo e os dados continuam aqui;
 * para religar, use LESSONS=1 no infra/.env (o Docker passa para a API e para o site) e faca o deploy de novo.
 */
export const LESSONS = process.env.NEXT_PUBLIC_LESSONS === "1";
