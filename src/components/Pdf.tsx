import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { recordLesson, snapshot } from '../lib/profile';
GlobalWorkerOptions.workerSrc = worker;
export default function Pdf({ id, url }: { id: string; url: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(() => Math.max(1, Math.floor(snapshot().lessons[id]?.position || 1)));
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    let active = true;
    const job = getDocument({ url, withCredentials: false });
    job.promise
      .then((d) => {
        if (active) {
          setPage((n) => Math.min(n, d.numPages));
          setDoc(d);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      void job.destroy();
    };
  }, [url]);
  useEffect(() => {
    if (!doc) return;
    let active = true;
    let stop = () => {};
    doc
      .getPage(page)
      .then(async (sheet) => {
        const canvas = ref.current;
        if (!active || !canvas) return;
        const view = sheet.getViewport({ scale: 1 });
        const viewport = sheet.getViewport({ scale: Math.min(1250 / view.width, 1900 / view.height) });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const task = sheet.render({ canvas, viewport });
        stop = () => task.cancel();
        await task.promise;
        if (active) recordLesson(id, { position: page });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      stop();
    };
  }, [page, doc, id]);
  if (error) return <p role="alert">Не удалось прочитать PDF. Проверьте доступ к файлу или откройте оригинал.</p>;
  return (
    <>
      <div className="study-tools">
        <button className="chip" disabled={page <= 1 || !doc} onClick={() => setPage(page - 1)}>
          Назад
        </button>
        <span aria-live="polite">{doc ? page + ' / ' + doc.numPages : 'Загрузка PDF…'}</span>
        <button className="chip" disabled={!doc || page >= doc.numPages} onClick={() => setPage(page + 1)}>
          Далее
        </button>
        <button className="chip" onClick={() => setZoom(zoom === 1 ? 1.6 : 1)}>
          {zoom === 1 ? 'Увеличить' : 'По ширине'}
        </button>
      </div>
      <div className="paper-view">
        <canvas aria-label={'Страница ' + page} ref={ref} style={{ width: zoom * 100 + '%' }} />
      </div>
    </>
  );
}
