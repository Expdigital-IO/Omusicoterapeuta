"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

type Lesson = { title: string; summary: string; module: string; videoUrl: string | null; body: string };

function embed(url: string) {
  const yt = url.match(/(?:youtu\.be\/|v=)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return url;
}

export default function LessonPage() {
  const { slug } = useParams<{ slug: string }>();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    api<{ lesson: Lesson }>(`/lessons/${slug}`).then((r) => setLesson(r.lesson))
      .catch((e) => { if (e instanceof ApiError && (e.status === 402 || e.status === 401)) setLocked(true); });
  }, [slug]);
  if (locked) return <div className="card mx-auto mt-16 max-w-md text-center"><p>Esta aula e exclusiva para assinantes.</p><Link href="/#planos" className="btn-primary mt-6">Ver planos</Link></div>;
  if (!lesson) return <p className="py-16 animate-pulse">Carregando...</p>;
  return (
    <article className="mx-auto max-w-3xl py-12">
      <Link href="/aulas" className="text-sm text-sage">← Aulas</Link>
      <p className="mt-6 text-sm uppercase tracking-widest text-sage">{lesson.module}</p>
      <h1 className="mt-2 font-display text-4xl">{lesson.title}</h1>
      {lesson.videoUrl && (
        <div className="mt-8 aspect-video overflow-hidden rounded-3xl bg-ink">
          <iframe src={embed(lesson.videoUrl)} className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen title={lesson.title} />
        </div>
      )}
      <div className="mt-8 whitespace-pre-line text-lg leading-relaxed text-ink/80">{lesson.body}</div>
    </article>
  );
}
