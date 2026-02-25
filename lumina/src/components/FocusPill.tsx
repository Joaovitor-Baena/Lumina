import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Play, Square, Pause, Target } from 'lucide-react';

export function FocusPill() {
    // Estado para os minutos e segundos (Inicializa com 25min placeholder)
    const [timeLeft, setTimeLeft] = useState(25 * 60);
    // Armazena a duração padrão pra reset
    const [initialTime, setInitialTime] = useState(25 * 60);
    // Estado do relogio (rodando ou não) - COMEÇA DESLIGADO PARA EVITAR ZUMBIS
    const [isActive, setIsActive] = useState(false);
    // Nome da tarefa e Tipo
    const [activeTaskTitle, setActiveTaskTitle] = useState("Sessão de Foco Livre");
    const [isTargeted, setIsTargeted] = useState(false);

    // Refs para acessar estados recentes dentro dos Event Listeners sem stale closures
    const timeLeftRef = useRef(timeLeft);
    const initialTimeRef = useRef(initialTime);

    useEffect(() => {
        timeLeftRef.current = timeLeft;
        initialTimeRef.current = initialTime;
    }, [timeLeft, initialTime]);

    // Carrega TUDO fresco
    const initializePill = async () => {
        try {
            let timerStr: string | null = null;
            try { timerStr = await invoke<string>('get_setting', { key: 'focusTimerMinutes' }); } catch (e) { }

            if (timerStr) {
                const secs = Number(timerStr) * 60;
                setTimeLeft(secs);
                setInitialTime(secs);
            } else {
                setTimeLeft(25 * 60);
                setInitialTime(25 * 60);
            }

            // A inicialização limpa mantém o fallback como Sessão de Foco Livre.
        } catch (error) {
            console.error("Erro ao inicializar pílula:", error);
        }
    };

    // Traz os dados iniciais SEMPRE no primeiro boot
    useEffect(() => {
        initializePill();

        // Listener de Foco da Tela: Só altera o Tempo Atual se o timer estiver intacto e Dispara o Relógio
        const handleFocus = async () => {
            try {
                // A Inicialização Genérica só atua se o `isTargeted` (focus individual não foi acionado)
                const timerStr = await invoke<string>('get_setting', { key: 'focusTimerMinutes' });
                if (timerStr && !isTargeted) {
                    const fallbackSecs = Number(timerStr) * 60;
                    if (timeLeftRef.current === initialTimeRef.current) {
                        setTimeLeft(fallbackSecs);
                    }
                    setInitialTime(fallbackSecs);
                    // Garante que o placeholder retorne caso tenha saído de um Foco Específico
                    setActiveTaskTitle("Sessão de Foco Livre");
                }

                // O GRANDE FIX: Acordar o timer apenas quando a tela for Focada pelo Tauri main.rs
                setIsActive(true);
            } catch (e) { }
        };

        window.addEventListener('focus', handleFocus);

        // Listener Global: Se o backend apontar uma tarefa individual
        const unlistenEngage = listen<{ title: string | null, duration: number | null }>('focus-engaged', (event) => {
            const payload = event.payload;

            // Se for chamada Específica
            if (payload.title) {
                setActiveTaskTitle(payload.title);
                setIsTargeted(true);
            } else {
                setActiveTaskTitle("Sessão de Foco Livre");
                setIsTargeted(false);
            }

            // O Timer semente muda apenas se hover duração definida na tarefa. Se não, busca do Setting Global
            const setupTime = async () => {
                let finalSecs = 25 * 60; // Default absoluto
                if (payload.duration) {
                    finalSecs = payload.duration * 60;
                } else {
                    try {
                        const timerStr = await invoke<string>('get_setting', { key: 'focusTimerMinutes' });
                        if (timerStr) finalSecs = Number(timerStr) * 60;
                    } catch (e) { }
                }

                setTimeLeft(finalSecs);
                setInitialTime(finalSecs);
                setIsActive(true); // Engata 1ª marcha automática quando surge na tela
            };

            setupTime();
        });

        // Cleanup duplo
        return () => {
            window.removeEventListener('focus', handleFocus);
            unlistenEngage.then(f => f());
        }
    }, [isTargeted]);

    // Motor do Relógio (Cronômetro)
    useEffect(() => {
        let interval: number | undefined;

        if (isActive && timeLeft > 0) {
            interval = window.setInterval(() => {
                setTimeLeft((time) => time - 1);
            }, 1000);
        } else if (timeLeft === 0) {
            setIsActive(false);
            window.clearInterval(interval);
            // Aqui futuramente pode-se tocar um som de "Pomodoro Concluído"
        }

        return () => window.clearInterval(interval);
    }, [isActive, timeLeft]);

    // Formatação "MM:SS"
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const timeString = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

    const handleToggleTimer = () => {
        setIsActive(!isActive);
    };

    // Parar e Fechar a Janela Pílula, enviando a ação para o Rust
    const handleStopFocus = async () => {
        try {
            // Zera ativo para travar contagem
            setIsActive(false);
            // Reseta temporizador pra próxima vez com a variável guardada
            setTimeLeft(initialTime);
            // Diz ao Rust para esconder esta window e revelar main
            await invoke('stop_focus');
        } catch (e) {
            console.error(e);
        }
    };

    return (
        // Contêiner Raiz do Widget ocupa 100% da viewport (w-screen h-screen).
        // Removemos margins, shadow forte externa e padding excessivo.
        <div
            className="w-screen h-screen bg-emerald-950/95 border border-emerald-500/30 rounded-full flex items-center justify-between px-4 select-none cursor-move transition-all overflow-hidden"
            onPointerDown={() => getCurrentWindow().startDragging()}
        >

            {/* ESQUERDA: Indicador de Atividade e Título */}
            <div className="flex items-center gap-3 pointer-events-none">
                <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-900/40 border border-emerald-500/30">
                    <div className={`absolute inset-0 bg-emerald-400 rounded-full blur opacity-40 transition-opacity duration-700 ${isActive ? 'animate-pulse' : 'hidden'}`} />
                    {isActive ? (
                        <Play className="text-emerald-300 relative z-10 ml-0.5" size={14} />
                    ) : (
                        <Pause className="text-emerald-500/50 relative z-10" size={14} />
                    )}
                </div>

                <div className="flex flex-col">
                    <span className="text-emerald-50 text-[13px] font-medium tracking-wide max-w-[140px] truncate flex items-center gap-1.5" title={activeTaskTitle}>
                        {isTargeted && <Target size={12} className="text-amber-400" />}
                        {activeTaskTitle}
                    </span>
                    <span className={`text-[10px] uppercase font-bold tracking-widest ${isActive ? 'text-emerald-400/80 pt-0.5' : 'text-emerald-700'}`}>
                        {isActive ? 'Cultivando Energia...' : 'Em Pausa'}
                    </span>
                </div>
            </div>

            {/* DIREITA: Mostrador Numérico e Botões */}
            <div className="flex items-center gap-4">
                {/* Relógio Monoespaçado */}
                <span className={`text-2xl font-light tracking-tighter font-mono ${isActive ? 'text-emerald-50' : 'text-emerald-500/50'}`}>
                    {timeString}
                </span>

                <div className="h-6 w-px bg-emerald-900/40" />

                {/* Controles do Widget (stopPropagation previne Drag) */}
                <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
                    <button
                        onClick={handleToggleTimer}
                        className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-emerald-800/40 text-emerald-400/80 hover:text-emerald-300"
                        title={isActive ? "Pausar" : "Retomar"}
                    >
                        {isActive ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
                    </button>

                    <button
                        onClick={handleStopFocus}
                        className="w-8 h-8 rounded-full bg-rose-500/10 hover:bg-rose-[0.15] text-rose-400 flex items-center justify-center transition-all group"
                        title="Parar Foco"
                    >
                        <Square size={14} fill="currentColor" className="group-hover:scale-95 transition-transform" />
                    </button>
                </div>
            </div>

        </div>
    );
}
