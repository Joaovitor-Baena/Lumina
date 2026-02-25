import React, { useState, useEffect, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ChevronLeft, ChevronRight, Trash2, AlertTriangle, Calendar as CalIcon, Plus } from 'lucide-react';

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

interface TasksByDate {
    [dateString: string]: Task[];
}

export function Calendar() {
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [tasks, setTasks] = useState<Task[]>([]);

    // States do Formulário
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [scheduledTime, setScheduledTime] = useState('');
    const [durationMinutes, setDurationMinutes] = useState(30);
    const [weightOptions, setWeightOptions] = useState<WeightOption[]>(DEFAULT_WEIGHT_OPTIONS);
    const [selectedWeight, setSelectedWeight] = useState(DEFAULT_WEIGHT_OPTIONS[1]);

    // Manipulação de Alertas Modais
    const [taskToDelete, setTaskToDelete] = useState<number | null>(null);

    // Navegação entre meses de Data
    const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
    const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));

    const getDaysInMonth = (year: number, month: number) => {
        return new Date(year, month + 1, 0).getDate();
    };

    const getFirstDayOfMonth = (year: number, month: number) => {
        return new Date(year, month, 1).getDay();
    };

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);

    const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

    const formatDateKey = (d: Date) => {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const selectedDateKey = formatDateKey(selectedDate);

    const tasksByDate = useMemo(() => {
        const groupedDict: TasksByDate = {};
        tasks.forEach(t => {
            const dateKey = t.due_date?.split('T')[0] || t.due_date;
            if (dateKey) {
                if (!groupedDict[dateKey]) groupedDict[dateKey] = [];
                groupedDict[dateKey].push(t);
            }
        });
        return groupedDict;
    }, [tasks]);

    const activeTasks = tasksByDate[selectedDateKey] || [];

    // Busca de Tarefas por Mês vindo do Banco de Dados
    useEffect(() => {
        fetchTasks();
    }, [currentMonth]); // Toda vez que clica em Next/Prev Month

    const fetchTasks = async () => {
        try {
            // Sincroniza configurações globais
            const [leveStr, mediaStr, densaStr] = await Promise.all([
                invoke<string>('get_setting', { key: 'weightLight' }),
                invoke<string>('get_setting', { key: 'weightMedium' }),
                invoke<string>('get_setting', { key: 'weightHeavy' })
            ]).catch(() => [null, null, null]);

            const newOpts = [...DEFAULT_WEIGHT_OPTIONS];
            if (leveStr) newOpts[0].value = parseInt(leveStr);
            if (mediaStr) newOpts[1].value = parseInt(mediaStr);
            if (densaStr) newOpts[2].value = parseInt(densaStr);

            setWeightOptions(newOpts);
            setSelectedWeight(newOpts[1]);

            // Sincroniza tarefas
            const loaded: Task[] = await invoke('get_tasks');
            setTasks(loaded);
        } catch (error) {
            console.error("Erro ao buscar tarefas do SQLite:", error);
        }
    };

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;

        try {
            // Cria a Tarefa diretamente atrelada ao Dia Selecionado
            const dueDateStr = formatDateKey(selectedDate);
            await invoke('add_task', {
                title: newTaskTitle,
                weight: selectedWeight.value,
                weightLabel: selectedWeight.label,
                dueDate: dueDateStr,
                scheduledTime: scheduledTime,
                durationMinutes: durationMinutes
            });
            setNewTaskTitle('');
            setSelectedWeight(weightOptions[1]);
            setScheduledTime('');
            setDurationMinutes(30);
            fetchTasks();
        } catch (error) {
            console.error("Erro ao agendar meta:", error);
        }
    };


    // Chamado pelo Modal em Botão Confirmar Deletar
    const confirmDeleteTask = async () => {
        if (taskToDelete === null) return;
        try {
            await invoke('delete_task', { id: taskToDelete });
            fetchTasks();
        } catch (error) {
            console.error(error);
        } finally {
            setTaskToDelete(null);
        }
    };

    // Montando o Grid
    const blanks = Array.from({ length: firstDay });
    const days = Array.from({ length: daysInMonth }).map((_, i) => i + 1);

    return (
        <div className="w-full flex flex-col lg:flex-row gap-8 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* Esquerda: O Calendário Grid (aprox. 60%) */}
            <div className="lg:w-3/5 glass-panel p-6 rounded-2xl flex flex-col gap-6 border border-emerald-500/10">

                {/* Header do Calendário */}
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-medium text-emerald-50 flex items-center gap-2">
                        <CalIcon className="text-emerald-400" size={24} />
                        {monthNames[month]} {year}
                    </h2>
                    <div className="flex gap-2">
                        <button onClick={prevMonth} className="w-8 h-8 rounded-lg bg-black/40 hover:bg-emerald-500/20 text-emerald-300 flex items-center justify-center transition-colors">
                            <ChevronLeft size={18} />
                        </button>
                        <button onClick={nextMonth} className="w-8 h-8 rounded-lg bg-black/40 hover:bg-emerald-500/20 text-emerald-300 flex items-center justify-center transition-colors">
                            <ChevronRight size={18} />
                        </button>
                    </div>
                </div>

                {/* Grid */}
                <div>
                    <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-medium text-emerald-500/60 uppercase tracking-widest">
                        {weekDays.map(d => <div key={d}>{d}</div>)}
                    </div>

                    <div className="grid grid-cols-7 gap-2">
                        {blanks.map((_, i) => (
                            <div key={`blank-${i}`} className="h-14 rounded-xl bg-transparent" />
                        ))}

                        {days.map(day => {
                            const dateOfCell = new Date(year, month, day);
                            const cellKey = formatDateKey(dateOfCell);
                            const isSelected = selectedDateKey === cellKey;
                            const isToday = formatDateKey(new Date()) === cellKey;
                            const hasTasks = tasksByDate[cellKey] && tasksByDate[cellKey].length > 0;

                            return (
                                <div
                                    key={day}
                                    onClick={() => setSelectedDate(dateOfCell)}
                                    className={`h-14 rounded-xl flex flex-col p-1.5 cursor-pointer transition-all border ${isSelected
                                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-50 shadow-[0_0_15px_rgba(52,211,153,0.2)] scale-105'
                                        : 'bg-black/30 border-transparent hover:border-emerald-500/30 text-zinc-300 hover:bg-white/5'
                                        }`}
                                >
                                    <span className={`text-sm font-medium ml-1 ${isToday && !isSelected ? 'text-emerald-400 font-bold' : ''}`}>
                                        {day}
                                    </span>
                                    {hasTasks && (
                                        <div className="mt-auto flex gap-1 px-1">
                                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Direita: Tarefas do Dia Selecionado (aprox. 40%) */}
            <div className="lg:w-2/5 glass-panel p-6 rounded-2xl flex flex-col gap-6 border border-emerald-500/10">
                <div className="border-b border-emerald-900/30 pb-4">
                    <div className="flex items-center gap-2 text-emerald-300 mb-1">
                        <CalIcon size={18} />
                        <h3 className="font-medium text-lg">Tarefas Agendadas</h3>
                    </div>
                    <p className="text-sm text-emerald-500/60">
                        Visualizando o dia <span className="text-emerald-300">{selectedDate.getDate()} de {monthNames[month]}</span>
                    </p>
                </div>

                <div className="flex-1 flex flex-col gap-3 min-h-[250px] overflow-y-auto hide-scrollbar">
                    {activeTasks.map(task => (
                        <div key={task.id} className="group relative overflow-hidden p-4 rounded-xl bg-black/40 border border-emerald-900/30 flex items-center justify-between hover:border-emerald-500/50 hover:bg-black/60 transition-all duration-300 shadow-lg">
                            {/* Brilho Lateral Dinâmico v2.0 */}
                            <div className={`absolute left-0 top-0 bottom-0 w-1 transition-colors
                                ${task.weight_label === 'Leve' ? 'bg-emerald-500/60 shadow-[0_0_10px_rgba(16,185,129,0.8)]' : ''}
                                ${task.weight_label === 'Média' ? 'bg-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.8)]' : ''}
                                ${task.weight_label === 'Densa' ? 'bg-rose-500/60 shadow-[0_0_10px_rgba(244,63,94,0.8)]' : ''}
                            `} />

                            <div className="flex flex-col gap-1 ml-2">
                                <span className={`text-[15px] font-medium transition-colors ${task.done ? 'text-zinc-500 line-through decoration-emerald-900/50' : 'text-emerald-50'}`}>
                                    {task.title}
                                </span>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`text-[10px] px-2 py-0.5 rounded font-medium border
                                        ${task.weight_label === 'Leve' ? 'bg-emerald-500/10 text-emerald-300/80 border-emerald-500/30' : ''}
                                        ${task.weight_label === 'Média' ? 'bg-amber-500/10 text-amber-300/80 border-amber-500/30' : ''}
                                        ${task.weight_label === 'Densa' ? 'bg-rose-500/10 text-rose-300/80 border-rose-500/30' : ''}
                                    `}>
                                        {task.weight_label}
                                    </span>
                                    {(task.scheduled_time || task.duration_minutes > 0) && (
                                        <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded font-medium text-emerald-300/80 w-fit flex items-center gap-1">
                                            {task.scheduled_time ? `${task.scheduled_time} ` : ''}({task.duration_minutes}m)
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={() => setTaskToDelete(task.id)}
                                className="opacity-0 group-hover:opacity-100 p-1.5 bg-black/40 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-all border border-white/5"
                            >
                                <Trash2 size={14} />
                            </button>
                        </div>
                    ))}

                    {activeTasks.length === 0 && (
                        <div className="text-zinc-600 text-sm italic text-center py-6">
                            Nenhuma tarefa agendada para este dia.
                        </div>
                    )}
                </div>

                {/* Novo Agendamento */}
                <form onSubmit={handleAddTask} className="mt-auto flex flex-col gap-3">
                    <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="Adicionar Tarefa ao dia..."
                        className="w-full bg-black/50 border border-emerald-900/40 rounded-xl px-4 py-2.5 text-sm text-emerald-50 outline-none focus:border-emerald-500/50"
                    />
                    <div className="flex flex-col sm:flex-row gap-2 w-full">
                        <div className="flex-[2] flex items-center bg-black/40 border border-emerald-900/30 rounded-xl px-3 transition-colors focus-within:border-emerald-500/50">
                            <span className="text-xs text-emerald-500/50 mr-2 font-medium">Às</span>
                            <div className="relative w-full">
                                <input
                                    type="time"
                                    value={scheduledTime}
                                    style={{ colorScheme: 'dark' }}
                                    onChange={(e) => setScheduledTime(e.target.value)}
                                    className="bg-transparent text-sm text-emerald-100 outline-none focus:outline-none focus:ring-0 w-full [&::-webkit-calendar-picker-indicator]:hidden cursor-text
                                               [&::-webkit-datetime-edit-hour-field:focus]:bg-emerald-500/20 [&::-webkit-datetime-edit-hour-field:focus]:text-emerald-300
                                               [&::-webkit-datetime-edit-minute-field:focus]:bg-emerald-500/20 [&::-webkit-datetime-edit-minute-field:focus]:text-emerald-300"
                                    placeholder="00:00"
                                />
                            </div>
                        </div>
                        <div className="flex-[2] flex items-center bg-black/40 border border-emerald-900/30 rounded-xl px-3 transition-colors focus-within:border-emerald-500/50">
                            <span className="text-xs text-emerald-500/50 mr-2 font-medium">Por</span>
                            <input
                                type="number"
                                value={durationMinutes}
                                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                                className="bg-transparent text-sm text-emerald-100 outline-none focus:outline-none focus:ring-0 w-full text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                placeholder="30"
                            />
                            <span className="text-xs text-emerald-500/50 ml-1 font-medium">min</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 justify-between w-full mt-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {weightOptions.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setSelectedWeight(opt)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all shrink-0 ${selectedWeight.value === opt.value
                                        ? `${opt.bg} ${opt.color} border ${opt.border} shadow-[0_0_15px_rgba(52,211,153,0.1)]`
                                        : 'text-zinc-500 hover:bg-white/5 border border-transparent'
                                        }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <button
                            type="submit"
                            disabled={!newTaskTitle.trim()}
                            title="Agendar Tarefa"
                            className="p-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 font-medium disabled:opacity-50 transition-colors shrink-0 shadow-lg"
                        >
                            <Plus size={20} />
                        </button>
                    </div>
                </form>

            </div>

            {/* Custom Modal Confirmation */}
            {
                taskToDelete !== null && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center animate-in fade-in zoom-in duration-200">
                        <div className="bg-emerald-950/90 border border-emerald-500/30 p-6 rounded-2xl flex flex-col gap-4 shadow-2xl max-w-sm w-full mx-4">
                            <div className="flex items-center gap-3 text-rose-400">
                                <AlertTriangle size={24} />
                                <h3 className="font-medium text-lg text-emerald-50">Deletar Agendamento?</h3>
                            </div>
                            <p className="text-emerald-100/70 text-sm leading-relaxed">
                                Tem certeza que deseja apagar esta semente de meta? Esta ação não pode ser desfeita.
                            </p>
                            <div className="flex justify-end gap-3 mt-4">
                                <button
                                    onClick={() => setTaskToDelete(null)}
                                    className="px-4 py-2 text-emerald-100/70 hover:text-emerald-50 hover:bg-white/5 rounded-lg transition-colors text-sm font-medium"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={confirmDeleteTask}
                                    className="px-5 py-2 bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 hover:shadow-[0_0_15px_rgba(244,63,94,0.3)] rounded-lg transition-all text-sm font-bold flex items-center gap-2"
                                >
                                    <Trash2 size={16} />
                                    Eliminar
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

        </div >
    );
}
