import { useState, useEffect } from 'react';
import { Droplet } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Sidebar } from './components/Sidebar';
import { EnergyCanvas } from './components/EnergyCanvas';
import { Blueprints } from './components/Blueprints';
import { Notes } from './components/Notes';
import { Settings } from './components/Settings';
import { Calendar as CalendarPage } from './components/Calendar';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';



function App() {
  // Estado que controla qual aba/tela está ativa atualmente.
  // Começamos o aplicativo sempre na aba 'meu-dia'.
  const [activeTab, setActiveTab] = useState('meu-dia');

  // Estado para a data selecionada no Módulo Agenda da Home Page (formato YYYY-MM-DD)
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    // Ajusta o offset pra garantir que seja a "data local" e não UTC direto
    const offset = today.getTimezoneOffset() * 60000;
    return new Date(today.getTime() - offset).toISOString().split('T')[0];
  });

  // Estado local para armazenar a hidratação do usuário
  const [water, setWater] = useState(0);
  const [waterGoal, setWaterGoal] = useState(8);

  // Estado temporário para controlar a animação css (efeito "ripple" da água)
  const [isWaterAnimating, setIsWaterAnimating] = useState(false);

  // Estado para o Mini Seletor de Datas customizado
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarViewMonth, setCalendarViewMonth] = useState(new Date());

  // Carrega configurações globais logo no ínicio e ajeita o Listener Global de Atualizações
  useEffect(() => {
    async function fetchGlobalSettings() {
      try {
        const wGoal = await invoke<string>('get_setting', { key: 'waterGoal' });
        if (wGoal) {
          setWaterGoal(Number(wGoal));
        }
      } catch (e) {
        console.error("Falha ao puxar limite de Água:", e);
      }
    }
    fetchGlobalSettings();

    // Quando salvar nas configs, repuxa os dados para ajustar a UI dos copos.
    const unlistenSettings = listen('settings-updated', () => {
      fetchGlobalSettings();
    });

    return () => {
      unlistenSettings.then(f => f());
    };
  }, []);

  // Manipulador do clique no botão de água
  const handleDrinkWater = async () => {
    if (water >= waterGoal) return;

    // Atualiza o estado da água
    setWater(prev => prev + 1);

    // Dispara a animação
    setIsWaterAnimating(true);

    // Notar para o ecossistema (ex: Mascot) que bebeu água
    await emit('water-drank');

    // Remove a classe de animação após 600ms (tempo exato para completar e poder clicar de novo)
    setTimeout(() => {
      setIsWaterAnimating(false);
    }, 600);
  };

  // Funções Utilitárias para o Mini-Calendário customizado
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const mYear = calendarViewMonth.getFullYear();
  const mMonth = calendarViewMonth.getMonth();
  const blanks = Array.from({ length: getFirstDayOfMonth(mYear, mMonth) });
  const days = Array.from({ length: getDaysInMonth(mYear, mMonth) }).map((_, i) => i + 1);
  const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  return (
    // Contêiner principal da aplicação. 100vw/100vh flex-col.
    <div className="h-screen w-screen bg-[#0A120E] flex flex-col overflow-hidden text-emerald-50 font-sans relative">

      {/* LUZES DE FUNDO (Background Glows) - movidas para o fundo absoluto do z-index, com pointer-events-none */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none -z-10" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-emerald-800/10 rounded-full blur-[140px] pointer-events-none -z-10" />

      {/* Barra de Título Nativa e Arrastável via JS */}
      <div
        onPointerDown={() => getCurrentWindow().startDragging()}
        className="h-10 w-full bg-[#050907] flex items-center justify-between px-3 border-b border-emerald-900/30 shrink-0 select-none cursor-grab active:cursor-grabbing z-[9999]"
      >
        {/* Esquerda: Logo/Título (pointer-events-none para não atrapalhar o drag) */}
        <div className="flex items-center gap-2 pointer-events-none pl-1">
          <Droplet className="w-4 h-4 text-emerald-500" /> {/* Substitui o Leaf sugerido pelo Droplet que já importamos para o tema líquido */}
          <span className="text-xs font-semibold tracking-widest text-emerald-500/80 uppercase">LUMINA</span>
        </div>

        {/* Direita: Controles Nativos (stopPropagation é OBRIGATÓRIO aqui para não bugar o arrasto) */}
        <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
          <button onClick={() => getCurrentWindow().minimize()} className="w-9 h-8 flex items-center justify-center hover:bg-white/10 rounded transition-colors text-stone-400 hover:text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          </button>
          <button onClick={() => getCurrentWindow().toggleMaximize()} className="w-9 h-8 flex items-center justify-center hover:bg-white/10 rounded transition-colors text-stone-400 hover:text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>
          </button>
          <button onClick={() => getCurrentWindow().close()} className="w-9 h-8 flex items-center justify-center hover:bg-red-500/90 rounded transition-colors text-stone-400 hover:text-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>

      {/* ÁREA ABAIXO DA TITLEBAR (Sidebar + Conteúdo Principal) */}
      <div className="flex-1 flex overflow-hidden relative z-10">

        {/* SIDEBAR (Barra lateral de navegação) */}
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* ÁREA DE CONTEÚDO PRINCIPAL */}
        <main className="flex-1 flex flex-col bg-white/[0.02] h-full overflow-hidden">
          {/* Header com o Liquid Engine e o Título */}
          <header className="px-8 py-6 border-b border-emerald-900/20 flex flex-col md:flex-row items-center justify-between shrink-0 bg-black/20 backdrop-blur-md gap-4 relative z-50">
            <div className="flex items-center gap-6">
              <h2 className="text-2xl font-light text-emerald-50 tracking-tight whitespace-nowrap">
                {/* O título muda dinamicamente baseado na aba ativa */}
                {activeTab === 'meu-dia' && 'Meu Dia'}
                {activeTab === 'jornadas' && 'Jornadas'}
                {activeTab === 'cadernos' && 'Cadernos'}
                {activeTab === 'metas' && 'Agenda'}
              </h2>

              {/* Seletor de Datas apenas no Meu Dia (Home) - ESTILO GLASSMORPHISM */}
              {activeTab === 'meu-dia' && (
                <div className="relative flex items-center gap-2 bg-black/40 border border-emerald-900/30 rounded-xl p-1">
                  <button
                    onClick={() => {
                      const d = new Date();
                      setSelectedDate(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0]);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${selectedDate === new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0] ? 'bg-emerald-500/20 text-emerald-300' : 'text-zinc-400 hover:text-emerald-100'}`}
                  >
                    Hoje
                  </button>
                  <button
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + 1);
                      setSelectedDate(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0]);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${selectedDate === new Date(new Date().setDate(new Date().getDate() + 1) - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0] ? 'bg-emerald-500/20 text-emerald-300' : 'text-zinc-400 hover:text-emerald-100'}`}
                  >
                    Amanhã
                  </button>

                  {/* Botão Dropdown Customizado para abrir calendário lindo */}
                  <button
                    onClick={() => setIsCalendarOpen(!isCalendarOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-black/40 rounded-lg text-emerald-100 text-sm hover:bg-emerald-500/20 transition-colors border border-emerald-900/30"
                  >
                    <CalendarIcon size={14} className="text-emerald-400" />
                    {selectedDate.split('-').reverse().join('/')}
                  </button>

                  {/* O POPUP DO CALENDÁRIO MINI (Absolute Position) */}
                  {isCalendarOpen && (
                    <div className="absolute top-[calc(100%+8px)] right-0 w-64 p-3 bg-black/80 backdrop-blur-xl border border-emerald-500/30 rounded-2xl shadow-2xl z-50 animate-in fade-in slide-in-from-top-2">
                      <div className="flex items-center justify-between mb-3 text-emerald-50">
                        <button onClick={() => setCalendarViewMonth(new Date(mYear, mMonth - 1, 1))} className="p-1 hover:bg-white/10 rounded-md transition-colors"><ChevronLeft size={16} /></button>
                        <span className="text-sm font-medium">{monthNames[mMonth]} {mYear}</span>
                        <button onClick={() => setCalendarViewMonth(new Date(mYear, mMonth + 1, 1))} className="p-1 hover:bg-white/10 rounded-md transition-colors"><ChevronRight size={16} /></button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center">
                        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
                          <div key={i} className="text-[10px] font-bold text-emerald-500/50 mb-1">{d}</div>
                        ))}
                        {blanks.map((_, i) => <div key={`b-${i}`} />)}
                        {days.map(d => {
                          const cellDateStr = `${mYear}-${String(mMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                          const isSel = selectedDate === cellDateStr;
                          return (
                            <button
                              key={d}
                              onClick={() => { setSelectedDate(cellDateStr); setIsCalendarOpen(false); }}
                              className={`h-7 w-7 rounded-full text-sm flex items-center justify-center transition-all ${isSel ? 'bg-emerald-500 text-black font-bold shadow-[0_0_10px_rgba(52,211,153,0.4)]' : 'text-emerald-50 hover:bg-emerald-500/30 hover:text-white font-medium'}`}
                            >
                              {d}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </div>

            {/* SEÇÃO DA DIREITA (ÁGUA E BOTÃO FOCUS) */}
            <div className="flex items-center gap-4">
              {/* LIQUID ENGINE (Gamificação Silenciosa) */}
              <div className={`glass-pill px-4 py-2 rounded-2xl flex items-center gap-3 transition-transform duration-300 ${isWaterAnimating ? 'scale-105 border-emerald-400/50' : 'border-emerald-900/30'}`}>

                {/* Renderizamos X pequenos divs iterando um array invisível com base no limite real configurado */}
                {/* Scroll Wrapper com Flex-Wrap para acomodar muitas gotas */}
                <div className="flex gap-1.5 flex-wrap max-w-[220px] justify-end max-h-[40px] overflow-hidden">
                  {[...Array(waterGoal)].map((_, i) => (
                    <div
                      key={`glass-${waterGoal}-${i}`}
                      className={`w-1.5 h-4 rounded-full animate-in fade-in zoom-in duration-500 shrink-0 transition-colors ${i < water
                        ? 'bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.5)]' // Copo bebido brilha
                        : 'bg-zinc-800' // Restante fica apagado
                        }`}
                      style={{ animationDelay: `${i * 40}ms`, animationFillMode: 'both' }}
                    />
                  ))}
                </div>

                <div className="w-px h-6 bg-emerald-900/40" />

                <button
                  onClick={handleDrinkWater}
                  disabled={water >= waterGoal}
                  className="text-cyan-400 hover:text-cyan-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed group"
                  title="Registrar um copo d'água"
                >
                  <Droplet size={20} className={isWaterAnimating ? 'animate-pulse text-emerald-300' : 'group-hover:-translate-y-0.5 transition-transform'} />
                </button>
              </div>

              {/* BOTÃO MÁGICO DE FOCO PROFUNDO (Chama a janela Pill) */}
              {activeTab === 'meu-dia' && (
                <button
                  onClick={() => invoke('start_focus', { title: null, duration: null })}
                  className="ml-6 px-5 py-2 rounded-xl bg-emerald-500 text-emerald-950 font-bold text-sm tracking-wide shadow-[0_0_20px_rgba(52,211,153,0.3)] hover:shadow-[0_0_25px_rgba(52,211,153,0.5)] hover:-translate-y-0.5 transition-all outline-none"
                >
                  Entrar em Fluxo
                </button>
              )}
            </div>
          </header>

          {/* Área de rolagem para o conteúdo */}
          <div className="flex-1 overflow-y-auto hide-scrollbar p-10 relative">
            {activeTab === 'meu-dia' && <EnergyCanvas selectedDate={selectedDate} />}
            {activeTab === 'jornadas' && <Blueprints />}
            {activeTab === 'cadernos' && <Notes />}

            {activeTab === 'metas' && <CalendarPage />}

            {activeTab === 'settings' && <Settings />}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
