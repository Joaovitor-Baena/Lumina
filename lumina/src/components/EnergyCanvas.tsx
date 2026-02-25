import React, { useState, useEffect } from 'react';
// Importamos o invoke da API principal do Tauri. É esta função que cria a "ponte" assíncrona (IPC)
// entre o mundo Javascript/React e as funções #[tauri::command] que escrevemos no Rust.
import { invoke } from '@tauri-apps/api/core';
import { CheckCircle2, Plus, Battery, BatteryWarning, Trash2, Edit2, X, Save, Check, Target } from 'lucide-react';

// ----------------------------------------------------------------------------
// 1. TIPAGENS (O mapa do tesouro para o TypeScript)
// ----------------------------------------------------------------------------
// A interface Task espelha EXATAMENTE a struct Task que definimos no Rust (main.rs).
// Graças ao 'serde' no Rust, o JSON recebido bate certinho com essa interface.
interface Task {
    id: number;
    title: string;
    weight: number;
    weight_label: string;
    done: boolean;
    created_at: string;
    due_date: string;
    scheduled_time: string;
    duration_minutes: number;
}

interface WeightOption {
    label: string;
    value: number;
    color: string;
    bg: string;
    border: string;
}

const DEFAULT_WEIGHT_OPTIONS: WeightOption[] = [
    { label: 'Leve', value: 10, color: 'text-emerald-300', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
    { label: 'Média', value: 30, color: 'text-amber-300', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
    { label: 'Densa', value: 60, color: 'text-rose-300', bg: 'bg-rose-500/10', border: 'border-rose-500/30' },
];

const MAX_ENERGY = 100;

interface EnergyCanvasProps {
    selectedDate: string;
}

export function EnergyCanvas({ selectedDate }: EnergyCanvasProps) {
    // --------------------------------------------------------------------------
    // 2. ESTADOS DO REACT (O cérebro do componente)
    // --------------------------------------------------------------------------
    const [tasks, setTasks] = useState<Task[]>([]);
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [weightOptions, setWeightOptions] = useState<WeightOption[]>(DEFAULT_WEIGHT_OPTIONS);
    const [selectedWeight, setSelectedWeight] = useState(DEFAULT_WEIGHT_OPTIONS[1]); // Começa com Média por padrão
    const [scheduledTime, setScheduledTime] = useState('');
    const [durationMinutes, setDurationMinutes] = useState(30);
    const [isAdding, setIsAdding] = useState(false);

    // Estados de edição de Tarefa
    const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
    const [editTaskTitle, setEditTaskTitle] = useState('');
    const [editTaskWeight, setEditTaskWeight] = useState(DEFAULT_WEIGHT_OPTIONS[0]);

    // --------------------------------------------------------------------------
    // 3. RECUPERANDO DADOS DO RUST (Read)
    // --------------------------------------------------------------------------
    // useEffect recarrega sempre que o 'selectedDate' muda.
    useEffect(() => {
        const initData = async () => {
            // Sincroniza configurações globais
            try {
                const [leveStr, mediaStr, densaStr] = await Promise.all([
                    invoke<string>('get_setting', { key: 'weightLight' }),
                    invoke<string>('get_setting', { key: 'weightMedium' }),
                    invoke<string>('get_setting', { key: 'weightHeavy' })
                ]);

                const newOpts = [...DEFAULT_WEIGHT_OPTIONS];
                if (leveStr) newOpts[0].value = parseInt(leveStr);
                if (mediaStr) newOpts[1].value = parseInt(mediaStr);
                if (densaStr) newOpts[2].value = parseInt(densaStr);

                setWeightOptions(newOpts);
                setSelectedWeight(newOpts[1]); // Reseta pro default carregado
            } catch (e) {
                console.error("Erro carregando configurações no Canvas:", e);
            }

            // Sincroniza Tarefas
            await fetchTasks();
        };

        initData();
    }, [selectedDate]);

    const fetchTasks = async () => {
        try {
            const loadedTasks: Task[] = await invoke('get_tasks', { dateFilter: selectedDate });
            setTasks(loadedTasks);
        } catch (error) {
            console.error("Erro ao buscar tarefas do SQLite via Rust:", error);
        }
    };

    // --------------------------------------------------------------------------
    // 4. LÓGICA DE ENERGIA VITAL
    // --------------------------------------------------------------------------
    // Calcula o total de energia (peso) apenas das tarefas ativas (done === false).
    // O método 'reduce' soma todos os valores de 'weight' do array.
    const currentEnergyUsed = tasks
        .filter(t => !t.done)
        .reduce((total, task) => total + task.weight, 0);

    // Calcula a porcentagem para preencher a barrinha na UI.
    const energyPercentage = Math.min((currentEnergyUsed / MAX_ENERGY) * 100, 100);

    // Decide a cor da barra. Acima de 80, o usuário está sobrecarregado (vermelho).
    const isOverloaded = currentEnergyUsed >= 80;
    const barColor = isOverloaded ? 'bg-rose-400' : 'bg-emerald-400';

    // --------------------------------------------------------------------------
    // 5. INSERINDO DADOS NO RUST (Create)
    // --------------------------------------------------------------------------
    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault(); // Impede que o formulário recarregue a página
        if (!newTaskTitle.trim()) return;

        // Antigo bloqueio rígido estava aqui. Agora permitimos adicionar livremente (Overage visual)


        setIsAdding(true);
        try {
            // Magia da Escrita: Chamamos o 'add_task' indicando a data selecionada como dueDate
            await invoke('add_task', {
                title: newTaskTitle,
                weight: selectedWeight.value,
                weightLabel: selectedWeight.label,
                dueDate: selectedDate,
                scheduledTime: scheduledTime,
                durationMinutes: durationMinutes
            });

            // Limpa os inputs e recarrega a lista novinha do Banco de Dados.
            setNewTaskTitle('');
            setSelectedWeight(weightOptions[1]);
            setScheduledTime('');
            setDurationMinutes(30);
            await fetchTasks();
        } catch (error) {
            console.error("Erro ao cruzar ponte IPC para salvar tarefa:", error);
        } finally {
            setIsAdding(false);
        }
    };

    // --------------------------------------------------------------------------
    // 6. EDITANDO E DELETANDO (Update & Delete via SQLite)
    // --------------------------------------------------------------------------
    const handleDeleteTask = async (id: number) => {
        try {
            await invoke('delete_task', { id });
            await fetchTasks();
        } catch (error) {
            console.error("Erro ao deletar tarefa:", error);
        }
    };

    const startEditing = (task: Task) => {
        setEditingTaskId(task.id);
        setEditTaskTitle(task.title);
        const weightOpt = weightOptions.find(w => w.value === task.weight) || weightOptions[0];
        setEditTaskWeight(weightOpt);
    };

    const saveEdit = async (id: number) => {
        if (!editTaskTitle.trim()) return;

        // Verificação visual não bloqueia edição

        try {
            await invoke('update_task', {
                id,
                title: editTaskTitle,
                weight: editTaskWeight.value,
                weightLabel: editTaskWeight.label
            });
            setEditingTaskId(null);
            await fetchTasks();
        } catch (error) {
            console.error("Erro ao atualizar tarefa:", error);
        }
    };

    const cancelEdit = () => {
        setEditingTaskId(null);
    };
    // --------------------------------------------------------------------------
    const handleToggleTask = async (id: number, currentStatus: boolean) => {
        try {
            // Chamamos o comando Rust passando o ID e o novo status invertido.
            await invoke('toggle_task', { id, done: !currentStatus });
            // Recarregamos as tarefas para ver a mudança refletir na UI.
            await fetchTasks();
        } catch (error) {
            console.error("Erro ao alterar status da tarefa:", error);
        }
    };

    // --------------------------------------------------------------------------
    // 7. DIVIDINDO AS LISTAS PARA A UI
    // --------------------------------------------------------------------------
    const pendingTasks = tasks.filter(t => !t.done);
    const doneTasks = tasks.filter(t => t.done);

    // --------------------------------------------------------------------------
    // 8. RENDERIZAÇÃO ("O Quadro de Pintura" do React e Tailwind)
    // --------------------------------------------------------------------------
    return (
        <div className="w-full max-w-4xl mx-auto space-y-8 animate-float pb-10">

            {/* ---------------- BARRA DE ENERGIA VITAL ---------------- */}
            <section className="glass-pill rounded-2xl p-6 border border-emerald-500/10">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-emerald-100 font-medium flex items-center gap-2">
                        <Battery className={isOverloaded ? "text-rose-400" : "text-emerald-400"} size={20} />
                        Carga Diária Limitada
                    </h3>
                    <span className={`text-sm font-mono ${isOverloaded ? 'text-rose-300' : 'text-emerald-300'}`}>
                        {currentEnergyUsed} / {MAX_ENERGY}
                    </span>
                </div>

                {/* Fundo da barra */}
                <div className="h-3 w-full bg-black/40 rounded-full overflow-hidden border border-emerald-900/30">
                    {/* O enchimento dinâmico da barra. Mudamos o 'width' via style do React usando % */}
                    <div
                        className={`h-full ${barColor} transition-all duration-700 ease-out shadow-[0_0_10px_rgba(52,211,153,0.5)]`}
                        style={{ width: `${energyPercentage}%` }}
                    />
                </div>
                {isOverloaded && (
                    <p className="text-rose-400/80 text-xs mt-3 flex items-center gap-1">
                        <BatteryWarning size={14} /> Foco extremo exigido hoje. Evite novas distrações.
                    </p>
                )}
            </section>

            {/* ---------------- FORMULÁRIO DE NOVA TAREFA ---------------- */}
            <section className="glass-pill rounded-3xl p-2 border border-emerald-500/10 flex flex-col sm:flex-row gap-2">
                <form onSubmit={handleAddTask} className="flex-1 flex flex-col sm:flex-row w-full gap-2">
                    {/* Input da Tarefa e Configurações de Tempo */}
                    <div className="flex flex-col gap-2 flex-1">
                        <input
                            type="text"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            placeholder="O que vamos focar hoje?"
                            className="w-full bg-black/50 border border-emerald-900/40 rounded-xl px-4 py-3 text-emerald-50 placeholder:text-zinc-600 outline-none focus:border-emerald-500/50 transition-colors"
                            disabled={isAdding}
                        />

                        <div className="flex gap-2">
                            <div className="flex items-center bg-black/40 border border-emerald-900/30 rounded-lg px-3 transition-colors focus-within:border-emerald-500/50">
                                <span className="text-xs text-emerald-500/50 mr-2 font-medium">Às</span>
                                <input
                                    type="time"
                                    value={scheduledTime}
                                    onChange={(e) => setScheduledTime(e.target.value)}
                                    className="bg-transparent text-sm text-emerald-100 outline-none focus:outline-none focus:ring-0 [&::-webkit-calendar-picker-indicator]:hidden cursor-text w-[60px]"
                                    title="Horário"
                                    placeholder="00:00"
                                    disabled={isAdding}
                                />
                            </div>
                            <div className="flex items-center bg-black/40 border border-emerald-900/30 rounded-lg px-3 transition-colors focus-within:border-emerald-500/50">
                                <span className="text-xs text-emerald-500/50 mr-2 font-medium">Por</span>
                                <input
                                    type="number"
                                    value={durationMinutes}
                                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                                    className="bg-transparent text-sm text-emerald-100 outline-none focus:outline-none focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none w-[40px] text-center"
                                    title="Duração Estimada"
                                    placeholder="30"
                                    disabled={isAdding}
                                />
                                <span className="text-xs text-emerald-500/50 ml-1 font-medium">min</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 px-2 sm:px-0">
                        {weightOptions.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => setSelectedWeight(opt)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all ${selectedWeight.value === opt.value
                                    ? `${opt.bg} ${opt.color} border ${opt.border} shadow-[0_0_15px_rgba(52,211,153,0.1)]`
                                    : 'text-zinc-500 hover:bg-white/5 border border-transparent'
                                    }`}
                                disabled={isAdding}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="submit"
                        disabled={isAdding || !newTaskTitle.trim()}
                        className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 p-3 rounded-2xl ml-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Plus size={20} />
                    </button>
                </form>
            </section>

            {/* ---------------- LISTAGENS EM COLUNAS ---------------- */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Coluna: Em Cultivo (Pendentes) */}
                <div className="space-y-4">
                    <h4 className="text-zinc-500 text-sm font-medium tracking-wider uppercase mb-4 pl-2">
                        Em Cultivo ({pendingTasks.length})
                    </h4>
                    {pendingTasks.map((task) => (
                        <div
                            key={task.id}
                            className="group relative p-5 rounded-2xl bg-black/40 backdrop-blur-md border border-emerald-900/30 flex flex-col gap-3 hover:border-emerald-500/50 hover:bg-black/60 transition-all duration-500 shadow-xl overflow-hidden"
                        >
                            {/* Brilho Lateral Dinâmico v2.0 */}
                            <div className={`absolute left-0 top-0 bottom-0 w-1.5 transition-colors
                                ${task.weight_label === 'Leve' ? 'bg-emerald-500/60 shadow-[0_0_10px_rgba(16,185,129,0.8)]' : ''}
                                ${task.weight_label === 'Média' ? 'bg-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.8)]' : ''}
                                ${task.weight_label === 'Densa' ? 'bg-rose-500/60 shadow-[0_0_10px_rgba(244,63,94,0.8)]' : ''}
                            `} />

                            <div className="flex items-start gap-4 ml-1">
                                {/* Botão Fazer/Desfazer Tarefa */}
                                <button
                                    onClick={() => handleToggleTask(task.id, task.done)}
                                    className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all mt-0.5 ${task.done
                                        ? 'bg-emerald-500 border-emerald-500 shadow-[0_0_10px_rgba(52,211,153,0.4)]'
                                        : 'border-zinc-600 hover:border-emerald-500'
                                        }`}
                                >
                                    {task.done && <Check size={14} className="text-black" />}
                                </button>

                                {editingTaskId === task.id ? (
                                    <div className="flex-1 flex flex-col gap-3">
                                        <input
                                            type="text"
                                            value={editTaskTitle}
                                            onChange={(e) => setEditTaskTitle(e.target.value)}
                                            className="bg-black/40 border border-emerald-900/50 text-emerald-50 px-3 py-2 rounded-lg outline-none focus:border-emerald-500/50 w-full text-sm"
                                            autoFocus
                                        />
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-1">
                                                {weightOptions.map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() => setEditTaskWeight(opt)}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all ${editTaskWeight.value === opt.value
                                                            ? `${opt.bg} ${opt.color} border ${opt.border} shadow-[0_0_15px_rgba(52,211,153,0.1)]`
                                                            : 'text-zinc-500 hover:bg-white/5 border border-transparent'
                                                            }`}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button onClick={cancelEdit} className="p-1.5 rounded bg-zinc-800/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/50 transition-colors">
                                                    <X size={14} />
                                                </button>
                                                <button onClick={() => saveEdit(task.id)} className="p-1.5 rounded bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/30 transition-colors">
                                                    <Save size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex-1 flex flex-col gap-2 min-w-0">
                                            <span className={`text-[15px] font-medium transition-colors truncate ${task.done ? 'text-zinc-500 line-through' : 'text-emerald-50'}`}>
                                                {task.title}
                                            </span>

                                            <div className="flex items-center gap-2">
                                                <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md w-fit
                                                    ${task.weight_label === 'Leve' ? 'bg-emerald-500/10 text-emerald-400' : ''}
                                                    ${task.weight_label === 'Média' ? 'bg-amber-500/10 text-amber-400' : ''}
                                                    ${task.weight_label === 'Densa' ? 'bg-rose-500/10 text-rose-400' : ''}`}>
                                                    {task.weight_label}
                                                </span>

                                                {(task.scheduled_time || task.duration_minutes > 0) && (
                                                    <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded font-medium text-emerald-300/80 flex items-center gap-1">
                                                        {task.scheduled_time ? `${task.scheduled_time} ` : ''}({task.duration_minutes}m)
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Botões de Ação (Surge no Hover) */}
                                        <div className="opacity-0 group-hover:opacity-100 flex flex-col gap-2 transition-opacity shrink-0 bg-black/40 p-1.5 rounded-lg border border-white/5">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    invoke('start_focus', { title: task.title, duration: task.duration_minutes > 0 ? task.duration_minutes : null });
                                                }}
                                                className="p-1.5 text-zinc-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-md transition-colors" title="Focar Esta Tarefa"
                                            >
                                                <Target size={14} />
                                            </button>
                                            <button onClick={(e) => { e.stopPropagation(); startEditing(task); }} className="p-1.5 text-zinc-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-md transition-colors" title="Editar Tarefa">
                                                <Edit2 size={14} />
                                            </button>
                                            <button onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id); }} className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors" title="Deletar Tarefa">
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                    {pendingTasks.length === 0 && (
                        <div className="text-zinc-500 text-sm text-center py-10 border border-dashed border-emerald-900/30 rounded-2xl bg-black/20 font-medium">
                            Nenhuma semente plantada ainda.
                        </div>
                    )}
                </div>

                {/* Coluna: Colhidas (Concluídas) */}
                <div className="space-y-4 opacity-70 hover:opacity-100 transition-opacity duration-500">
                    <h4 className="text-zinc-500 text-sm font-medium tracking-wider uppercase mb-4 pl-2">
                        Colhidas ({doneTasks.length})
                    </h4>
                    {doneTasks.map((task) => (
                        <div key={task.id} className="group relative overflow-hidden rounded-2xl p-4 bg-black/20 border border-emerald-900/10 flex items-start gap-4 transition-all hover:bg-black/40 hover:border-emerald-900/30">
                            <button
                                onClick={() => handleToggleTask(task.id, task.done)}
                                className="text-emerald-500/50 mt-1 hover:text-rose-400 transition-colors shrink-0"
                                title="Desmarcar Tarefa"
                            >
                                <CheckCircle2 size={20} />
                            </button>
                            <div className="flex-1">
                                <p className="text-zinc-500 text-sm line-through decoration-emerald-900/50">{task.title}</p>
                            </div>
                            <button onClick={() => handleDeleteTask(task.id)} className="opacity-0 group-hover:opacity-100 p-1.5 text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors shrink-0" title="Deletar Tarefa">
                                <Trash2 size={14} />
                            </button>
                        </div>
                    ))}
                </div>

            </div>

        </div>
    );
}
