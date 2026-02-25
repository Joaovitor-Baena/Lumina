import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Route, Plus, Edit2, Trash2, CheckCircle2, Circle, ChevronDown, ChevronUp, Save } from 'lucide-react';

interface Step {
    id: number;
    blueprint_id: number;
    title: string;
    done: boolean;
}

interface Blueprint {
    id: number;
    title: string;
    icon: string;
    done: boolean;
    steps: Step[];
}

export function Blueprints() {
    const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
    const [expandedIds, setExpandedIds] = useState<number[]>([]);

    // Estados para Edição/Criação de Jornada
    const [editingBpId, setEditingBpId] = useState<number | null>(null);
    const [editBpTitle, setEditBpTitle] = useState('');
    const [editBpIcon, setEditBpIcon] = useState('');

    useEffect(() => {
        fetchBlueprints();
    }, []);

    const fetchBlueprints = async () => {
        try {
            const data: Blueprint[] = await invoke('get_blueprints');
            setBlueprints(data);
        } catch (error) {
            console.error("Falha ao carregar jornadas:", error);
            alert("Não foi possível carregar suas Jornadas do banco de dados.");
        }
    };

    const toggleExpand = (id: number) => {
        setExpandedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const handleAddBlueprint = async () => {
        try {
            const id: number = await invoke('add_blueprint', { title: 'Nova Jornada', icon: '🎯' });
            await fetchBlueprints();
            const newBp = { id, title: 'Nova Jornada', icon: '🎯', done: false, steps: [] };
            startEditingBp(newBp);
        } catch (error) {
            console.error("Falha ao criar jornada:", error);
            alert("Erro ao criar a jornada no banco.");
        }
    };

    const startEditingBp = (bp: Blueprint) => {
        setEditingBpId(bp.id);
        setEditBpTitle(bp.title);
        setEditBpIcon(bp.icon);
    };

    const saveBp = async (id: number) => {
        try {
            await invoke('update_blueprint', { id, title: editBpTitle, icon: editBpIcon });
            setEditingBpId(null);
            await fetchBlueprints();
        } catch (error) {
            console.error("Erro ao salvar jornada:", error);
            alert("Problema de conexão ao salvar suas edições.");
        }
    };

    const deleteBp = async (id: number) => {
        if (confirm("Deseja realmente excluir esta jornada inteira? Todos os passos serão perdidos.")) {
            try {
                await invoke('delete_blueprint', { id });
                await fetchBlueprints();
            } catch (error) {
                console.error("Erro ao deletar jornada:", error);
                alert("Falha cataclísmica ao tentar deletar do banco local.");
            }
        }
    };

    const toggleBlueprint = async (id: number, currentDone: boolean) => {
        try {
            await invoke('toggle_blueprint', { id, done: !currentDone });
            await fetchBlueprints();
        } catch (error) {
            console.error("Erro ao concluir jornada:", error);
            alert("A atualização do status falhou.");
        }
    };

    // Etapas (Steps)
    const handleAddStep = async (bpId: number) => {
        try {
            await invoke('add_step', { blueprintId: bpId, title: 'Novo Passo detalhado' });
            await fetchBlueprints();
            if (!expandedIds.includes(bpId)) toggleExpand(bpId);
        } catch (error) {
            console.error("Erro ao adicionar passo:", error);
            alert("Não foi possível adicionar o novo passo no SQLite.");
        }
    };

    const toggleStep = async (stepId: number, currentDone: boolean) => {
        try {
            await invoke('toggle_step', { id: stepId, done: !currentDone });
            await fetchBlueprints();
        } catch (error) {
            console.error("Erro ao concluir passo:", error);
            alert("A atualização do status falhou.");
        }
    };

    const deleteStep = async (stepId: number) => {
        try {
            await invoke('delete_step', { id: stepId });
            await fetchBlueprints();
        } catch (error) {
            console.error("Erro ao deletar passo:", error);
            alert("Falha ao tentar remover o passo da trilha.");
        }
    };

    // Atualiza apenas localmente ao digitar, salva no SQLite ao perder o foco (onBlur)
    const updateStepTitleLocal = (bpId: number, stepId: number, newTitle: string) => {
        setBlueprints(blueprints.map(bp => {
            if (bp.id === bpId) {
                return {
                    ...bp,
                    steps: bp.steps.map(s => s.id === stepId ? { ...s, title: newTitle } : s)
                };
            }
            return bp;
        }));
    };

    const saveStepTitle = async (stepId: number, newTitle: string) => {
        try {
            await invoke('update_step', { id: stepId, title: newTitle });
            // Não precisa de fetch aqui pois o estado local já está atualizado, 
            // economizando carga na tela.
        } catch (error) {
            console.error("Erro ao salvar passo", error);
        }
    };

    const activeBlueprints = blueprints.filter(bp => !bp.done);
    const doneBlueprints = blueprints.filter(bp => bp.done);

    return (
        <div className="max-w-5xl mx-auto w-full flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">

            {/* Header Premium */}
            <div className="flex items-center justify-between border-b border-emerald-900/30 pb-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-emerald-500/10 rounded-2xl shadow-inner border border-emerald-500/20">
                        <Route className="w-7 h-7 text-emerald-400" />
                    </div>
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight text-emerald-50">Jornadas</h2>
                        <p className="text-base text-emerald-500/60 mt-1">Conquistes grandes metas através de micro-passos táticos.</p>
                    </div>
                </div>
                <button
                    onClick={handleAddBlueprint}
                    className="flex items-center gap-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-medium px-5 py-2.5 rounded-xl transition-all shadow-sm shrink-0"
                >
                    <Plus size={18} />
                    <span>Nova Jornada</span>
                </button>
            </div>

            {/* Grid Sober Premium */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                {activeBlueprints.map(bp => {
                    const isExpanded = expandedIds.includes(bp.id);
                    const isEditing = editingBpId === bp.id;
                    const totalSteps = bp.steps.length;
                    const doneSteps = bp.steps.filter(s => s.done).length;
                    const progress = totalSteps === 0 ? 0 : Math.round((doneSteps / totalSteps) * 100);

                    return (
                        <div key={bp.id} className="glass-panel p-8 rounded-[2rem] flex flex-col gap-6 border border-emerald-500/10 hover:border-emerald-500/30 transition-all group overflow-hidden relative">

                            {/* Reflexo lateral estiloso */}
                            <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-emerald-500/40 to-transparent rounded-l-[2rem] opacity-0 group-hover:opacity-100 transition-opacity" />

                            {/* Header da Jornada */}
                            <div className="flex items-start justify-between gap-4">
                                {isEditing ? (
                                    <div className="flex-1 flex gap-3">
                                        <input
                                            type="text"
                                            value={editBpIcon}
                                            onChange={e => setEditBpIcon(e.target.value)}
                                            className="w-16 bg-black/40 border border-emerald-900/50 rounded-xl text-center text-3xl outline-none"
                                            placeholder="Emoji"
                                        />
                                        <input
                                            type="text"
                                            value={editBpTitle}
                                            onChange={e => setEditBpTitle(e.target.value)}
                                            className="flex-1 bg-black/40 border border-emerald-900/50 rounded-xl px-4 py-2 text-lg font-medium outline-none text-emerald-50 placeholder:text-zinc-600"
                                            placeholder="Nome do Projeto..."
                                        />
                                        <button onClick={() => saveBp(bp.id)} className="p-3 text-emerald-400 hover:text-emerald-300 bg-emerald-500/20 rounded-xl transition-colors">
                                            <Save size={20} />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-4">
                                        <span className="text-5xl drop-shadow-lg">{bp.icon}</span>
                                        <div className="flex flex-col">
                                            <h3 className="text-2xl font-semibold tracking-tight text-emerald-50">{bp.title}</h3>
                                            <p className="text-sm font-medium text-emerald-500/60 mt-1">{doneSteps} de {totalSteps} passos resolvidos • <span className="text-emerald-400/80">{progress}% concluído</span></p>
                                        </div>
                                    </div>
                                )}

                                {!isEditing && (
                                    <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity pt-1">
                                        <button onClick={() => toggleBlueprint(bp.id, bp.done)} className="p-2 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300 rounded-lg transition-colors" title="Marcar como Concluída">
                                            <CheckCircle2 size={16} />
                                        </button>
                                        <button onClick={() => startEditingBp(bp)} className="p-2 bg-emerald-900/20 text-emerald-500/80 hover:bg-emerald-500/20 hover:text-emerald-300 rounded-lg transition-colors">
                                            <Edit2 size={16} />
                                        </button>
                                        <button onClick={() => deleteBp(bp.id)} className="p-2 bg-rose-900/10 text-rose-500/60 hover:bg-rose-500/20 hover:text-rose-400 rounded-lg transition-colors">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Barra de Progresso Arrojada */}
                            <div className="w-full h-2 bg-black/40 rounded-full overflow-hidden border border-emerald-500/10 shrink-0">
                                <div className="h-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)] transition-all duration-700 ease-out" style={{ width: `${progress}%` }} />
                            </div>

                            {/* Passos (Steps) */}
                            <div className="flex flex-col mt-2">
                                <div className="flex items-center justify-between mb-4 px-1">
                                    <button onClick={() => toggleExpand(bp.id)} className="flex items-center gap-2 text-sm font-medium text-emerald-500/80 hover:text-emerald-400 transition-colors uppercase tracking-widest bg-transparent">
                                        Planos de Ação
                                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                    </button>
                                    <button onClick={() => handleAddStep(bp.id)} className="text-sm font-medium text-emerald-400/80 hover:text-emerald-300 flex items-center gap-1.5 transition-colors">
                                        <Plus size={16} /> Registrar Passo
                                    </button>
                                </div>

                                {isExpanded && (
                                    <div className="flex flex-col gap-3 animate-in slide-in-from-top-2">
                                        {bp.steps.map(step => (
                                            <div key={step.id} className={`flex items-center gap-4 group/step p-3 rounded-xl border transition-all ${step.done ? 'bg-emerald-900/10 border-transparent hover:border-emerald-900/30' : 'bg-black/20 border-emerald-500/10 hover:border-emerald-500/30'}`}>
                                                <button onClick={() => toggleStep(step.id, step.done)} className={`shrink-0 transition-colors p-1 ${step.done ? 'text-emerald-500 drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'text-zinc-600 hover:text-emerald-400/50'}`}>
                                                    {step.done ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                                                </button>
                                                <input
                                                    type="text"
                                                    value={step.title}
                                                    onChange={(e) => updateStepTitleLocal(bp.id, step.id, e.target.value)}
                                                    onBlur={(e) => saveStepTitle(step.id, e.target.value)}
                                                    className={`flex-1 bg-transparent border-none outline-none text-[15px] font-medium transition-colors ${step.done ? 'text-emerald-50/30 line-through' : 'text-emerald-50/90 focus:text-white'}`}
                                                />
                                                <button onClick={() => deleteStep(step.id)} className="opacity-0 group-hover/step:opacity-100 text-zinc-600 hover:bg-rose-500/10 hover:text-rose-400 rounded-md transition-all p-2">
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        ))}
                                        {bp.steps.length === 0 && (
                                            <p className="text-sm text-zinc-600 text-center py-6 bg-black/10 rounded-xl border border-dashed border-emerald-900/30">
                                                Nenhum passo definido para esta jornada. Adicione seu primeiro alvo estratégico.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                        </div>
                    );
                })}
            </div>

            {/* Jornadas Concluídas */}
            {doneBlueprints.length > 0 && (
                <div className="mt-12 space-y-6">
                    <h3 className="text-zinc-500 text-sm font-medium tracking-wider uppercase pl-2 flex items-center gap-2">
                        <CheckCircle2 size={16} /> Jornadas Finalizadas ({doneBlueprints.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 opacity-60 hover:opacity-100 transition-opacity duration-500">
                        {doneBlueprints.map(bp => (
                            <div key={bp.id} className="group relative overflow-hidden rounded-2xl p-6 bg-black/20 border border-emerald-900/20 flex items-center justify-between transition-all hover:bg-black/40 hover:border-emerald-900/40">
                                <div className="flex items-center gap-4">
                                    <span className="text-3xl opacity-50 grayscale">{bp.icon}</span>
                                    <div>
                                        <h4 className="text-zinc-400 font-medium line-through decoration-emerald-900/50">{bp.title}</h4>
                                        <p className="text-xs text-zinc-600 mt-0.5">{bp.steps.length} passos resolvidos</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => toggleBlueprint(bp.id, bp.done)} className="p-2 text-emerald-500/50 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors" title="Restaurar Jornada">
                                        <Circle size={16} />
                                    </button>
                                    <button onClick={() => deleteBp(bp.id)} className="p-2 text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors" title="Deletar Permanentemente">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

        </div>
    );
}
