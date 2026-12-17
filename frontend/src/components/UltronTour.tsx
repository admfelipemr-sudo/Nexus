import { useEffect, useRef, useState } from 'react';
import { Check, Mic, Square } from 'lucide-react';
import { authHeaders } from '../lib/api';

/** Tour inicial do Nexus; a etapa VOZ grava a voz do dono. */
export const VOICE = 4;
const MAX_MS = 10000;

type Clip = { blob: Blob; secs: number };
type Voice = { lines: string[]; enrolled: boolean } | null;

// What Nexus can do, grouped, with something to say for each (matches its tools).
const SKILLS: Array<[string, string, string]> = [
  ['Dia a dia', 'Clima, busca na web, notícias, lembretes, agenda e resumo do dia', '“Nexus, remind me at 6 to call mom”'],
  ['E-mail', 'Lê seus e-mails não lidos e cria rascunhos; nada é enviado sem você confirmar', '“Nexus, any new email?”'],
  ['Seu PC', 'Abre/fecha apps e sites, encontra/move arquivos, controla mídia/volume/brilho/bloqueio, limpa temporários', '“Nexus, open Spotify and turn the volume up”'],
  ['Tela e navegador', 'Lê o que está na sua tela e controla navegador (abrir, clicar, digitar, ler páginas)', '“Nexus, what is on my screen?”'],
  ['Sistema', 'Uso de CPU, memória, GPU e apps; verificação completa do sistema', '“Nexus, system check please”'],
  ['Memória', 'Guarda fatos que você pede, lembra ou esquece quando você pedir', '“Nexus, remember I live in Pune”'],
  ['Auto-verificação', 'Runs its own regression tests, checks the health de your PC, and restarts itself', '“Nexus, run a self test”'],
  ['Segurança', 'Recon de bug bounty em alvos autorizados, com achados e relatório', '“Nexus, start a bug bounty on example.com”'],
  ['Sua voz', 'Responde só à sua voz depois de aprender. Você pode redefinir nas Configurações', '“Nexus, learn my voice” · “forget my voice”'],
];

export function NexusTour({ start, onClose }: { start: number; onClose: () => void }) {
  const [step, setEtapa] = useState(start);
  const [voice, setVoice] = useState<Voice>(null);
  useEffect(() => {
    fetch('/v1/nexus/voice', { headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setVoice(d))
      .catch(() => undefined);
  }, []);
  const steps = ['Bem-vindo', 'Como falar', 'O que eu faço', 'Sua tela', 'Sua voz', 'Pronto'];
  const last = step === steps.length - 1;
  // Skipping or finishing without a voiceprint still asks for one (it's what keeps
  // Nexus from obeying its own voice, videos and other people). "Depois" on that step closes.
  const close = () => (voice && !voice.enrolled && step !== VOICE ? setEtapa(VOICE) : onClose());
  return (
    <div className="jv-scrim jv-tour-scrim">
      <section className="jv-panel jv-tour" role="dialog" aria-modal="true" aria-label={`Configuração: ${steps[step]}`}>
        <div className="jv-tour-dots" aria-hidden>
          {steps.map((s, i) => <span key={s} className={i === step ? 'on' : i < step ? 'done' : ''} />)}
        </div>
        <small className="jv-tour-count">Etapa {step + 1} de {steps.length} · {steps[step]}</small>
        {step === 0 && (
          <>
            <h2>Eu sou o Nexus</h2>
            <p>Seu assistente neste PC. Eu respondo perguntas, controlo funções do PC, leio e-mails, crio lembretes e verifico o sistema — por voz.</p>
            <p>Esta configuração rápida mostra o básico e aprende sua voz, para eu aceitar comandos só de você. Leva cerca de um minuto.</p>
          </>
        )}
        {step === 1 && (
          <>
            <h2>Como falar comigo</h2>
            <ul>
              <li>Comece com <b>“Nexus”</b> e fale o pedido. Por um minuto depois da resposta, você pode continuar falando sem repetir o nome.</li>
              <li>Press <kbd>Space</kbd> or click the orb to turn listening on and def.</li>
              <li>Talk over me, or say <b>“stop”</b>, to cut me def.</li>
              <li>Prefere digitar? Use a caixa na parte de baixo.</li>
              <li>Qualquer ação que envia, apaga, paga ou publica espera seu <b>“sim”</b>.</li>
            </ul>
          </>
        )}
        {step === 2 && (
          <>
            <h2>O que eu posso fazer</h2>
            <dl className="jv-skills">
              {SKILLS.map(([name, what, ex]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{what}<small>{ex}</small></dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {step === 3 && (
          <>
            <h2>Sua tela</h2>
            <ul>
              <li><b>Esquerda:</b> the transcript de what we said.</li>
              <li><b>Direita:</b> Sistema (CPU, memory, graphics, brain speed), Now (what I'm doing) and Self test.</li>
              <li>Clique no título de um card para recolher.</li>
              <li><b>Topo direito:</b> ações feitas e Configurações. Em Configurações você pode redefinir voz e refazer este tour.</li>
            </ul>
          </>
        )}
        {step === VOICE && <VoiceSetup voice={voice} setVoice={setVoice} />}
        {last && (
          <>
            <h2>Tudo pronto</h2>
            <p>Tente dizer:</p>
            <ul>
              <li>“Nexus, como está o clima?”</li>
              <li>“Nexus, faz uma verificação do sistema.”</li>
              <li>“Nexus, me lembre em dez minutos de alongar.”</li>
            </ul>
            <p>Pressione <kbd>Espaço</kbd> para começar a ouvir.</p>
          </>
        )}
        <footer className="jv-tour-foot">
          {!last && <button className="jv-reset" onClick={step === VOICE ? onClose : close}>{step === VOICE ? 'Depois' : 'Pular configuração'}</button>}
          <span />
          {step > 0 && <button className="jv-reset" onClick={() => setEtapa(step - 1)}>Voltar</button>}
          <button className="jv-reset jv-go" onClick={() => (last ? close() : setEtapa(step + 1))} autoFocus>
            {last ? 'Concluir' : 'Próximo'}
          </button>
        </footer>
      </section>
    </div>
  );
}

function VoiceSetup({ voice, setVoice }: { voice: Voice; setVoice: (v: Voice) => void }) {
  const lines = voice?.lines ?? [];
  const enrolled = !!voice?.enrolled;
  const setEnrolled = (e: boolean) => setVoice({ lines, enrolled: e });
  const [clips, setClips] = useState<(Clip | null)[]>([null, null, null]);
  const [rec, setRec] = useState<number | null>(null); // line being recorded
  const [secs, setSecs] = useState(0);
  const [status, setStatus] = useState('');
  const recRef = useRef<{ r: MediaRecorder; stream: MediaStream; t0: number; timer: number } | null>(null);

  useEffect(() => () => recRef.current?.stream.getTracks().forEach((t) => t.stop()), []);

  const stop = () => recRef.current?.r.state === 'recording' && recRef.current.r.stop();

  const record = async (i: number) => {
    if (rec !== null) return stop();
    setStatus('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && parts.push(e.data);
      const t0 = performance.now();
      r.onstop = () => {
        clearInterval(recRef.current?.timer);
        stream.getTracks().forEach((t) => t.stop());
        const s = (performance.now() - t0) / 1000;
        recRef.current = null;
        setRec(null);
        if (s < 1.5) return setStatus('That was too short. Press record, read the whole sentence, then stop.');
        setClips((c) => c.map((x, j) => (j === i ? { blob: new Blob(parts, { type: r.mimeType }), secs: s } : x)));
      };
      r.start();
      const timer = window.setInterval(() => {
        const ms = performance.now() - t0;
        setSecs(ms / 1000);
        if (ms > MAX_MS) r.stop();
      }, 100);
      recRef.current = { r, stream, t0, timer };
      setSecs(0);
      setRec(i);
    } catch (e) {
      setStatus(`Microphone unavailable: ${(e as Error).message}`);
    }
  };

  const save = async () => {
    const form = new FormData();
    clips.forEach((c, i) => c && form.append(`clip${i}`, c.blob, `clip${i}.webm`));
    setStatus('Learning your voice…');
    try {
      const r = await fetch('/v1/nexus/voice', { method: 'POST', headers: authHeaders(), body: form });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.detail || `error ${r.status}`);
      setEnrolled(true);
      setClips([null, null, null]);
      setStatus('Done. From now on I only take orders from your voice.');
    } catch (e) {
      setStatus(`Couldn't save it: ${(e as Error).message}`);
    }
  };

  const forget = async () => {
    await fetch('/v1/nexus/voice', { method: 'DELETE', headers: authHeaders() }).catch(() => undefined);
    setEnrolled(false);
    setStatus('Forgotten. I answer any voice until you record again.');
  };

  const next = clips.findIndex((c) => !c);
  return (
    <>
      <h2>Sua voz</h2>
      <p>
        {enrolled
          ? 'I already know your voice. Record again to replace it.'
          : 'Read each sentence out loud in your normal voice. I use them to tell you apart from my own voice, videos and other people.'}
      </p>
      <ol className="jv-voice">
        {(lines.length ? lines : ['…', '…', '…']).map((line, i) => (
          <li key={i} className={rec === i ? 'rec' : clips[i] ? 'ok' : i === next ? 'next' : ''}>
            <span className="jv-voice-line">“{line}”</span>
            <button
              className="jv-icon"
              onClick={() => void record(i)}
              disabled={!lines.length || (rec !== null && rec !== i)}
              aria-label={rec === i ? 'Stop recording' : clips[i] ? 'Record again' : 'Record'}
            >
              {rec === i ? <Square size={16} /> : clips[i] ? <Check size={16} /> : <Mic size={16} />}
            </button>
            {rec === i && <small className="jv-voice-rec">● Recording {secs.toFixed(1)} s · click to stop</small>}
          </li>
        ))}
      </ol>
      <div className="jv-voice-actions">
        <button className="jv-reset jv-go" onClick={() => void save()} disabled={next !== -1 || rec !== null}>
          Save as my voice
        </button>
        {enrolled && <button className="jv-reset" onClick={() => void forget()}>Reset my voice</button>}
      </div>
      <p className="jv-voice-status" role="status">{status}</p>
    </>
  );
}
