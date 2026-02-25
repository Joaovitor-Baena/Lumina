import { Sun, Route, Book, Settings, Calendar } from 'lucide-react';
import { Mascot } from './Mascot';

// Tipagem para as props do nosso componente Sidebar
// Isso garante que o TypeScript valide se estamos passando as funções e strings corretas.
interface SidebarProps {
    activeTab: string;
    setActiveTab: (tab: string) => void;
}

export function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
    // Lista de itens de navegação para facilitar a renderização (DRY - Don't Repeat Yourself)
    const navItems = [
        { id: 'meu-dia', label: 'Meu Dia', icon: Sun },
        { id: 'jornadas', label: 'Jornadas', icon: Route },
        { id: 'cadernos', label: 'Cadernos', icon: Book },
        { id: 'metas', label: 'Agenda', icon: Calendar },
    ];

    return (
        <aside className="w-64 border-r border-emerald-900/30 flex flex-col h-full bg-black/10">
            {/* Cabeçalho da Sidebar (Logo/Nome do App) */}
            <div className="p-6">
                <h1 className="text-2xl font-semibold tracking-tight text-emerald-50">
                    Lumina
                </h1>
                <p className="text-xs text-emerald-400/60 mt-1 uppercase tracking-wider font-medium">
                    Santuário de Foco
                </p>
            </div>

            {/* Menu de Navegação */}
            <nav className="flex-1 px-4 space-y-1 mt-4">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;

                    return (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${isActive
                                ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                                : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                                }`}
                        >
                            <Icon size={18} className={isActive ? 'text-emerald-400' : 'text-zinc-500'} />
                            {item.label}
                        </button>
                    );
                })}
            </nav>

            {/* Mascote Lume e Rodapé da Sidebar */}
            <div className="p-4 border-t border-emerald-900/30 flex flex-col items-center gap-4">
                <Mascot />
                <button
                    onClick={() => setActiveTab('settings')}
                    className={`w-full flex items-center justify-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'settings'
                        ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                        : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                        }`}
                >
                    <Settings size={18} className={activeTab === 'settings' ? 'text-emerald-400' : 'text-zinc-500'} />
                    Configurações
                </button>
            </div>
        </aside>
    );
}
