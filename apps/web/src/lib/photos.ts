import type { StaticImageData } from "next/image";

export type Photo = { src: StaticImageData; alt: string; position?: string };
/** Fotos de cada servico em /atendimentos. Sem foto, o texto e os formatos ficam lado a lado. */
export const SERVICE_PHOTOS: Partial<Record<string, Photo>> = {};
