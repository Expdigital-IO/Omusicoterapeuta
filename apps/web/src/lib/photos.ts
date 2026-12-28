import type { StaticImageData } from "next/image";
import tablet from "@/assets/foto-6876.jpg";
import maosJuntas from "@/assets/foto-6903.jpg";
import ukulele from "@/assets/foto-6974.jpg";
import mesa from "@/assets/foto-7183.jpg";
import bracosCruzados from "@/assets/foto-7235.jpg";
import pensativo from "@/assets/foto-7262.jpg";
import pandeiro from "@/assets/foto-7298.jpg";
import caxixis from "@/assets/foto-7363.jpg";

/** Fotos do carrossel automatico da pagina principal, na ordem em que aparecem. */
export const PORTRAITS: StaticImageData[] = [mesa, ukulele, maosJuntas, pensativo];

export type Photo = { src: StaticImageData; alt: string; position?: string };
/** Fotos de cada servico em /atendimentos (4:5). Sem foto, o texto e os formatos ficam lado a lado. */
export const SERVICE_PHOTOS: Partial<Record<string, Photo>> = {
  musicoterapia: { src: pandeiro, alt: "Guilherme Camargo sorri enquanto toca um pandeiro" },
  "iniciacao-musical": { src: ukulele, alt: "Guilherme Camargo toca ukulele sentado à mesa", position: "50% 28%" },
  aba: { src: bracosCruzados, alt: "Guilherme Camargo em pé, com os braços cruzados" },
  "coro-terapeutico": { src: caxixis, alt: "Guilherme Camargo segura um caxixi em cada mão" },
  supervisao: { src: tablet, alt: "Guilherme Camargo sentado à mesa, olhando para a câmera" },
  consultoria: { src: maosJuntas, alt: "Guilherme Camargo sorri à mesa, com as mãos juntas" },
};
