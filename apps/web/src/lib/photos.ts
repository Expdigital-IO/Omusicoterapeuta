import type { StaticImageData } from "next/image";
import aba from "@/assets/servico-aba.jpg";
import consultoria from "@/assets/servico-consultoria.jpg";
import coro from "@/assets/servico-coro-terapeutico.jpg";
import iniciacao from "@/assets/servico-iniciacao-musical.jpg";
import musicoterapia from "@/assets/servico-musicoterapia.jpg";
import supervisao from "@/assets/servico-supervisao.jpg";

export type Photo = { src: StaticImageData; alt: string; position?: string };
/** Fotos de cada servico em /atendimentos (4:5). Sem foto, o texto e os formatos ficam lado a lado. */
export const SERVICE_PHOTOS: Partial<Record<string, Photo>> = {
  musicoterapia: { src: musicoterapia, alt: "Guilherme Camargo sorri enquanto toca um pandeiro" },
  "iniciacao-musical": { src: iniciacao, alt: "Guilherme Camargo toca ukulele sentado à mesa", position: "50% 28%" },
  aba: { src: aba, alt: "Guilherme Camargo sorri, sentado à mesa com os braços cruzados" },
  "coro-terapeutico": { src: coro, alt: "Guilherme Camargo segura um caxixi em cada mão" },
  supervisao: { src: supervisao, alt: "Guilherme Camargo sentado à mesa, olhando para a câmera" },
  consultoria: { src: consultoria, alt: "Guilherme Camargo sorri à mesa, com as mãos juntas" },
};
