import { useEffect, useRef, useState } from 'react';
import type { Inspection } from '../lib/types';
import { bulkSave, clearInspections } from '../lib/db';
import { download, findingsCsv, parseExport, toExportFile } from '../lib/exporter';
import { Header, useOnline } from '../components/ui';

type InstallEvent = Event & { prompt: () => Promise<void> };

export function Data({ inspections, onChanged, onLoadDemo }: { inspections: Inspection[]; onChanged: () => void; onLoadDemo: () => void }) {
  const online = useOnline();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [quota, setQuota] = useState('');
  const [swReady, setSwReady] = useState<boolean | null>(null);

  const done = inspections.filter((i) => i.status === 'completada');
  const pending = done.filter((i) => !i.exported);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    navigator.storage?.estimate?.().then((e) => {
      if (e.usage != null && e.quota != null) setQuota(`${(e.usage / 1048576).toFixed(1)} MB de ${(e.quota / 1048576).toFixed(0)} MB`);
    });
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => setSwReady(!!r?.active));
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const exportJson = async () => {
    download(`inspecciones-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(toExportFile(done), null, 2), 'application/json');
    await bulkSave(done.map((i) => ({ ...i, exported: true })));
    onChanged();
    setMsg(`Se exportaron ${done.length} inspecciones.`);
  };

  return (
    <>
      <Header title="Datos" sub="Exporta, importa y revisa el estado de la app" />
      <div className="space-y-7 px-4 pb-6">
        <section>
          <h2 className="label !text-ink">Estado</h2>
          <ul className="mt-2 text-sm [&>li]:flex [&>li]:justify-between [&>li]:gap-3 [&>li]:border-t [&>li]:border-line [&>li]:py-2">
            <li>Conexión: <b style={{ color: online ? 'var(--ok)' : 'var(--warn)' }}>{online ? 'en línea' : 'sin conexión'}</b></li>
            <li>
              Modo sin conexión:{' '}
              <b>{swReady == null ? '…' : swReady ? 'listo ✓' : 'se activa en la versión publicada'}</b>
            </li>
            <li>Pendientes de exportar: <b>{pending.length}</b></li>
            {quota && <li>Almacenamiento: <b>{quota}</b></li>}
          </ul>
          {install && (
            <button type="button" className="btn btn-primary mt-3 w-full" onClick={() => install.prompt()}>
              Instalar en este dispositivo
            </button>
          )}
        </section>

        <section>
          <h2 className="label !text-ink">Exportar</h2>
          <p className="mt-2 text-sm text-muted">
            El JSON es el archivo que consume el pipeline de automatización. Las fotos quedan en el dispositivo.
          </p>
          <div className="mt-3 grid gap-2">
            <button type="button" className="btn btn-primary" disabled={!done.length} onClick={exportJson}>
              Exportar inspecciones (JSON)
            </button>
            <button
              type="button"
              className="btn"
              disabled={!done.length}
              onClick={() => download('hallazgos.csv', findingsCsv(done), 'text/csv')}
            >
              Exportar hallazgos (CSV)
            </button>
          </div>
        </section>

        <section>
          <h2 className="label !text-ink">Importar y ejemplos</h2>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            aria-label="Archivo JSON a importar"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const list = parseExport(await f.text());
                await bulkSave(list);
                onChanged();
                setMsg(`Se importaron ${list.length} inspecciones.`);
              } catch (err) {
                setMsg(err instanceof Error ? err.message : 'No se pudo importar el archivo.');
              }
              e.target.value = '';
            }}
          />
          <div className="mt-3 grid gap-2">
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Importar JSON</button>
            <button type="button" className="btn" onClick={onLoadDemo}>Cargar datos de ejemplo</button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await clearInspections(true);
                onChanged();
                setMsg('Datos de ejemplo eliminados.');
              }}
            >
              Borrar solo datos de ejemplo
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                if (!confirm('¿Borrar TODAS las inspecciones de este dispositivo? No se puede deshacer.')) return;
                await clearInspections(false);
                onChanged();
                setMsg('Se borraron todas las inspecciones.');
              }}
            >
              Borrar todo
            </button>
          </div>
        </section>

        <p role="status" className="min-h-5 text-center text-sm font-semibold">{msg}</p>
        <section>
          <h2 className="label !text-ink">Privacidad</h2>
          <p className="mt-2 text-sm text-muted">
            Las inspecciones, hallazgos y fotos se guardan solo en este dispositivo (IndexedDB). La app no tiene servidor propio,
            no usa cookies ni analítica y no envía tus datos a ningún lado: solo salen si tú exportas un archivo. Borrar los datos
            del sitio en el navegador o usar "Borrar todo" los elimina. El hosting (Vercel) puede registrar datos técnicos de acceso,
            como la IP, por seguridad.
          </p>
        </section>

        <p className="text-center text-xs text-muted">
          Proyecto de portafolio · plantillas genéricas y datos de ejemplo sintéticos. No sustituye procedimientos ni normativa.
        </p>
      </div>
    </>
  );
}
