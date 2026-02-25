import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Trash2, AlertTriangle, Plus, FileText, Calendar as CalendarIcon, Book, Bold, Italic, Underline, Heading1, Heading2, List } from 'lucide-react';

interface Note {
    id: number;
    title: string;
    content: string;
    updated_at: string;
}

export function Notes() {
    const [notes, setNotes] = useState<Note[]>([]);
    const [activeNoteId, setActiveNoteId] = useState<number | null>(null);
    const editorRef = useRef<HTMLDivElement>(null);
    const [menuPosition, setMenuPosition] = useState<{ x: number, y: number } | null>(null);
    const [noteToDelete, setNoteToDelete] = useState<number | null>(null);
    // Estado para traquear quais formatações estão ativas no cursor atual
    const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({});

    const activeNote = notes.find(n => n.id === activeNoteId);

    const checkActiveFormats = () => {
        const formats = {
            bold: document.queryCommandState('bold'),
            italic: document.queryCommandState('italic'),
            underline: document.queryCommandState('underline'),
            unorderedList: document.queryCommandState('insertUnorderedList'),
            h1: document.queryCommandValue('formatBlock') === 'h1',
            h2: document.queryCommandValue('formatBlock') === 'h2',
        };
        setActiveFormats(formats);
    };

    const handleSelection = () => {
        checkActiveFormats();

        const selection = window.getSelection();
        if (selection && !selection.isCollapsed && selection.toString().trim().length > 0) {
            const range = selection.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            // Apenas mostra o menu flutuante se houver espaço e estiver dentro do editor
            if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
                setMenuPosition({
                    x: rect.left + rect.width / 2,
                    y: rect.top - 45
                });
            } else {
                setMenuPosition(null);
            }
        } else {
            setMenuPosition(null);
        }
    };

    const execFormat = (command: string, value: string | undefined = undefined) => {
        document.execCommand(command, false, value);
        checkActiveFormats(); // Atualiza instantaneamente os botões
    };

    useEffect(() => {
        fetchNotes();
        // Escuta globalmente as mudanças de cursor/seleção para brilhar a toolbar
        document.addEventListener('selectionchange', handleSelection);
        return () => {
            document.removeEventListener('selectionchange', handleSelection);
        }
    }, []);

    const fetchNotes = async () => {
        try {
            const data: Note[] = await invoke('get_notes');
            setNotes(data);
            // Se não houver nota ativa e existirem notas, seleciona a primeira
            if (!activeNoteId && data.length > 0) {
                setActiveNoteId(data[0].id);
            }
        } catch (error) {
            console.error("Erro ao buscar notas:", error);
        }
    };

    const handleAddNote = async () => {
        try {
            const dataAtual = new Date().toLocaleDateString('pt-BR');
            const newId: number = await invoke('save_note', {
                id: null,
                title: 'Nova Anotação',
                content: '',
                updatedAt: dataAtual
            });
            await fetchNotes();
            setActiveNoteId(newId);
        } catch (error) {
            console.error("Erro ao adicionar nota:", error);
        }
    };

    const handleDeleteNote = async (e: React.MouseEvent, id: number) => {
        e.stopPropagation();
        setNoteToDelete(id);
    };

    const confirmDeleteNote = async () => {
        if (noteToDelete === null) return;
        try {
            await invoke('delete_note', { id: noteToDelete });
            if (activeNoteId === noteToDelete) {
                setActiveNoteId(null);
            }
            fetchNotes();
        } catch (error) {
            console.error("Erro ao deletar nota:", error);
        } finally {
            setNoteToDelete(null);
        }
    };

    // Atualiza localmente o texto para feedback visual instantâneo (60fps)
    const updateActiveNoteLocal = (field: 'title' | 'content', value: string) => {
        setNotes(prevNotes => prevNotes.map(n => {
            if (n.id === activeNoteId) {
                return { ...n, [field]: value, updated_at: new Date().toLocaleDateString('pt-BR') };
            }
            return n;
        }));
    };

    // Sincroniza o DOM real (editorRef) com o estado quando trocamos de nota.
    // Isso evita que o React jogue o cursor pro início no meio da digitação.
    useEffect(() => {
        if (editorRef.current && activeNote) {
            if (editorRef.current.innerHTML !== activeNote.content) {
                editorRef.current.innerHTML = activeNote.content || '';
            }
        }
    }, [activeNoteId]);

    // Persiste no SQLite quando o usuário para de focar no Input/Textarea
    const saveActiveNote = async () => {
        if (!activeNote) return;
        try {
            await invoke('save_note', {
                id: activeNote.id,
                title: activeNote.title,
                content: activeNote.content,
                updatedAt: new Date().toLocaleDateString('pt-BR')
            });
            // Opcional: Re-fetch pra garantir consistência, mas o estado local já está bom
            // await fetchNotes();
        } catch (error) {
            console.error("Erro ao salvar nota:", error);
        }
    };

    // Utilitário para limpar HTML do Preview do Caderno
    const stripHtml = (html: string) => {
        const tmp = document.createElement("DIV");
        tmp.innerHTML = html;
        return tmp.textContent || tmp.innerText || "Nenhum conteúdo...";
    };

    return (
        <div className="w-full h-[calc(100vh-140px)] flex flex-col md:flex-row gap-6 animate-in fade-in zoom-in-95 duration-500 pb-6">

            {/* Painel Esquerdo (Lista de Notas Responsive) */}
            <div className="w-full md:w-1/3 min-w-[300px] glass-panel rounded-2xl flex flex-col overflow-hidden border border-emerald-500/10 shrink-0">
                <div className="p-5 border-b border-emerald-900/30 flex items-center justify-between bg-black/20 shrink-0 backdrop-blur-md">
                    <h2 className="font-semibold tracking-tight text-emerald-50 flex items-center gap-2">
                        <Book size={18} className="text-emerald-400" />
                        Meus Cadernos
                    </h2>
                    <button
                        onClick={handleAddNote}
                        className="p-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-lg transition-colors shadow-sm"
                        title="Nova Anotação"
                    >
                        <Plus size={16} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2 hide-scrollbar">
                    {notes.map(note => (
                        <div
                            key={note.id}
                            onClick={() => setActiveNoteId(note.id)}
                            className={`p-4 rounded-xl cursor-pointer transition-all border group relative overflow-hidden ${activeNoteId === note.id
                                ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                                : 'bg-transparent border-transparent hover:bg-white/5'
                                }`}
                        >
                            {activeNoteId === note.id && (
                                <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500 rounded-l-xl" />
                            )}
                            <div className="flex items-start justify-between">
                                <h4 className={`text-base font-medium pr-2 truncate ${activeNoteId === note.id ? 'text-emerald-50' : 'text-zinc-400 group-hover:text-zinc-200'}`}>
                                    {note.title || 'Sem título'}
                                </h4>
                                <button
                                    onClick={(e) => handleDeleteNote(e, note.id)}
                                    className={`shrink-0 transition-opacity p-1.5 -mr-1.5 -mt-1.5 rounded-md ${activeNoteId === note.id ? 'opacity-100 hover:text-rose-400 text-zinc-500 hover:bg-rose-500/10' : 'opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10'}`}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                            <p className="text-sm text-zinc-500 mt-2 line-clamp-2 leading-relaxed">
                                {stripHtml(note.content)}
                            </p>
                            <div className="text-[11px] font-medium text-emerald-900/60 flex items-center gap-1 mt-3">
                                <CalendarIcon size={12} className="opacity-50" />
                                {note.updated_at}
                            </div>
                        </div>
                    ))}
                    {notes.length === 0 && (
                        <div className="text-center py-10 text-zinc-600 text-sm">
                            <FileText className="w-8 h-8 mx-auto mb-2 opacity-20" />
                            Nenhuma anotação.
                        </div>
                    )}
                </div>
            </div>

            {/* Painel Direito (Editor de Texto Produtivo) */}
            <div className="flex-1 w-full md:w-2/3 glass-panel rounded-2xl flex flex-col overflow-hidden border border-emerald-500/10">
                {activeNote ? (
                    <div className="flex flex-col h-full animate-in fade-in duration-300">
                        {/* Editor do Título Sober Premium */}
                        <div className="px-8 pt-8 pb-4 shrink-0 bg-transparent">
                            <input
                                type="text"
                                value={activeNote.title}
                                onChange={(e) => updateActiveNoteLocal('title', e.target.value)}
                                onBlur={saveActiveNote}
                                placeholder="Título Intrigante..."
                                className="w-full bg-transparent border-none text-3xl font-bold tracking-tight text-emerald-50 outline-none placeholder:text-zinc-700/50"
                            />
                        </div>

                        {/* Toolbar Dinâmica e Estática (Sober) */}
                        <div className="px-8 py-3 flex items-center gap-1.5 shrink-0 bg-transparent mb-2">
                            <button onMouseDown={(e) => { e.preventDefault(); execFormat('formatBlock', 'H1'); }} className={`p-1.5 rounded-md transition-colors ${activeFormats.h1 ? 'bg-emerald-500/30 text-emerald-200' : 'text-emerald-600 hover:text-emerald-300 hover:bg-emerald-500/10'}`} title="Título Principal">
                                <Heading1 size={17} />
                            </button>
                            <button onMouseDown={(e) => { e.preventDefault(); execFormat('formatBlock', 'H2'); }} className={`p-1.5 rounded-md transition-colors ${activeFormats.h2 ? 'bg-emerald-500/30 text-emerald-200' : 'text-emerald-600 hover:text-emerald-300 hover:bg-emerald-500/10'}`} title="Subtítulo">
                                <Heading2 size={17} />
                            </button>
                            <div className="w-px h-5 bg-emerald-900/30 mx-3" />
                            <button onMouseDown={(e) => { e.preventDefault(); execFormat('bold'); }} className={`p-1.5 rounded-md transition-colors ${activeFormats.bold ? 'bg-emerald-500/30 text-emerald-200' : 'text-emerald-600 hover:text-emerald-300 hover:bg-emerald-500/10'}`} title="Negrito">
                                <Bold size={17} />
                            </button>
                            <button onMouseDown={(e) => { e.preventDefault(); execFormat('italic'); }} className={`p-1.5 rounded-md transition-colors ${activeFormats.italic ? 'bg-emerald-500/30 text-emerald-200' : 'text-emerald-600 hover:text-emerald-300 hover:bg-emerald-500/10'}`} title="Itálico">
                                <Italic size={17} />
                            </button>
                            <button onMouseDown={(e) => { e.preventDefault(); execFormat('underline'); }} className={`p-1.5 rounded-md transition-colors ${activeFormats.underline ? 'bg-emerald-500/30 text-emerald-200' : 'text-emerald-600 hover:text-emerald-300 hover:bg-emerald-500/10'}`} title="Sublinhado">
                                <Underline size={17} />
                            </button>
                            <div className="w-px h-5 bg-emerald-900/30 mx-3" />
                            <button onMouseDown={(e) => { e.preventDefault(); execFormat('insertUnorderedList'); }} className={`p-1.5 rounded-md transition-colors ${activeFormats.unorderedList ? 'bg-emerald-500/30 text-emerald-200' : 'text-emerald-600 hover:text-emerald-300 hover:bg-emerald-500/10'}`} title="Lista de Marcadores">
                                <List size={17} />
                            </button>
                        </div>

                        {/* Menu Flutuante Opcional Remanescente */}
                        {menuPosition && (
                            <div
                                className="fixed z-50 flex items-center gap-1 p-1 bg-black/80 backdrop-blur-xl border border-emerald-500/20 rounded-xl shadow-2xl"
                                style={{ left: menuPosition.x, top: menuPosition.y, transform: 'translateX(-50%)' }}
                            >
                                <button onMouseDown={(e) => { e.preventDefault(); execFormat('formatBlock', 'H1'); }} className={`px-2.5 py-1 text-xs font-bold rounded transition-colors ${activeFormats.h1 ? 'text-emerald-100 bg-emerald-500/30' : 'text-zinc-400 hover:text-emerald-100 hover:bg-emerald-500/10'}`}>H1</button>
                                <button onMouseDown={(e) => { e.preventDefault(); execFormat('formatBlock', 'H2'); }} className={`px-2.5 py-1 text-xs font-bold rounded transition-colors ${activeFormats.h2 ? 'text-emerald-100 bg-emerald-500/30' : 'text-zinc-400 hover:text-emerald-100 hover:bg-emerald-500/10'}`}>H2</button>
                                <div className="w-px h-4 bg-zinc-700/50 mx-1" />
                                <button onMouseDown={(e) => { e.preventDefault(); execFormat('bold'); }} className={`px-2.5 py-1 text-xs font-bold rounded transition-colors ${activeFormats.bold ? 'text-emerald-100 bg-emerald-500/30' : 'text-zinc-400 hover:text-emerald-100 hover:bg-emerald-500/10'}`}>B</button>
                                <button onMouseDown={(e) => { e.preventDefault(); execFormat('italic'); }} className={`px-2.5 py-1 text-xs italic rounded transition-colors ${activeFormats.italic ? 'text-emerald-100 bg-emerald-500/30' : 'text-zinc-400 hover:text-emerald-100 hover:bg-emerald-500/10'}`}>I</button>
                                <button onMouseDown={(e) => { e.preventDefault(); execFormat('underline'); }} className={`px-2.5 py-1 text-xs underline rounded transition-colors ${activeFormats.underline ? 'text-emerald-100 bg-emerald-500/30' : 'text-zinc-400 hover:text-emerald-100 hover:bg-emerald-500/10'}`}>U</button>
                            </div>
                        )}

                        {/* Editor do Conteúdo (WYSIWYG DOM Seguro e Elegante) */}
                        <div className="flex-1 relative overflow-hidden flex flex-col px-8 pb-8">
                            <div
                                ref={editorRef}
                                className="w-full h-full overflow-y-auto bg-transparent border-none text-emerald-50/90 outline-none resize-none hide-scrollbar text-base font-medium leading-relaxed font-sans focus:outline-none focus:ring-0 [&>h1]:text-3xl [&>h1]:font-semibold [&>h1]:mt-8 [&>h1]:mb-4 [&>h1]:text-emerald-50 [&>h1]:tracking-tight [&>h2]:text-2xl [&>h2]:font-medium [&>h2]:mt-6 [&>h2]:mb-3 [&>h2]:text-emerald-100/90 [&>p]:mb-4 [&>p]:leading-loose [&>ul]:list-disc [&>ul]:pl-6 [&>ul>li]:mb-2 [&>ul>li]:text-emerald-100/80 [&>b]:font-bold [&>b]:text-emerald-50"
                                contentEditable
                                suppressContentEditableWarning
                                onMouseUp={handleSelection}
                                onKeyUp={handleSelection}
                                onInput={(e) => {
                                    // Sincroniza sutilmente no background
                                    updateActiveNoteLocal('content', e.currentTarget.innerHTML);
                                }}
                                onBlur={(e) => {
                                    setMenuPosition(null);

                                    // Salvar de verdade no banco SQLite quando tira foco
                                    const novoConteudo = e.currentTarget.innerHTML;
                                    invoke('save_note', {
                                        id: activeNote.id,
                                        title: activeNote.title,
                                        content: novoConteudo,
                                        updatedAt: new Date().toLocaleDateString('pt-BR')
                                    }).catch(console.error);
                                }}
                                data-placeholder="Comece a registrar a sua jornada..."
                            />
                        </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-zinc-600">
                        <Book className="w-16 h-16 mb-4 opacity-10" />
                        <p>Selecione ou crie um caderno para começar a escrever.</p>
                    </div>
                )}
            </div>

            {/* Custom Modal Confirmation */}
            {noteToDelete !== null && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center animate-in fade-in zoom-in duration-200">
                    <div className="bg-emerald-950/90 border border-emerald-500/30 p-6 rounded-2xl flex flex-col gap-4 shadow-2xl max-w-sm w-full mx-4">
                        <div className="flex items-center gap-3 text-rose-400">
                            <AlertTriangle size={24} />
                            <h3 className="font-medium text-lg text-emerald-50">Deletar Anotação?</h3>
                        </div>
                        <p className="text-emerald-100/70 text-sm leading-relaxed">
                            Tem certeza que deseja apagar este caderno? Esta ação não pode ser desfeita.
                        </p>
                        <div className="flex justify-end gap-3 mt-4">
                            <button
                                onClick={() => setNoteToDelete(null)}
                                className="px-4 py-2 text-emerald-100/70 hover:text-emerald-50 hover:bg-white/5 rounded-lg transition-colors text-sm font-medium"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={confirmDeleteNote}
                                className="px-5 py-2 bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 hover:shadow-[0_0_15px_rgba(244,63,94,0.3)] rounded-lg transition-all text-sm font-bold flex items-center gap-2"
                            >
                                <Trash2 size={16} />
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
