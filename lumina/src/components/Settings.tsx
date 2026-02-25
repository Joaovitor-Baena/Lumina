import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { emit } from '@tauri-apps/api/event';
import { save, open } from '@tauri-apps/plugin-dialog';
import { Settings as SettingsIcon, Droplet, Dumbbell, Save, Clock, DownloadCloud, UploadCloud, ShieldCheck } from 'lucide-react';

export function Settings() {
    const [waterGoal, setWaterGoal] = useState(8);
    const [weightLight, setWeightLight] = useState(10);
    const [weightMedium, setWeightMedium] = useState(30);
    const [weightHeavy, setWeightHeavy] = useState(40);
    const [focusTimer, setFocusTimer] = useState(25);
    const [isSaving, setIsSaving] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [isBackingUp, setIsBackingUp] = useState(false);

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        try {
            const wGoal = await invoke<string>('get_setting', { key: 'waterGoal' });
            if (wGoal) setWaterGoal(Number(wGoal));

            const wLight = await invoke<string>('get_setting', { key: 'weightLight' });
            if (wLight) setWeightLight(Number(wLight));

            const wMedium = await invoke<string>('get_setting', { key: 'weightMedium' });
            if (wMedium) setWeightMedium(Number(wMedium));

            const wHeavy = await invoke<string>('get_setting', { key: 'weightHeavy' });
            if (wHeavy) setWeightHeavy(Number(wHeavy));

            const fTimer = await invoke<string>('get_setting', { key: 'focusTimerMinutes' });
            if (fTimer) setFocusTimer(Number(fTimer));
        } catch (error) {
            console.error("Erro ao carregar configurações:", error);
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await invoke('save_setting', { key: 'waterGoal', value: waterGoal.toString() });
            await invoke('save_setting', { key: 'weightLight', value: weightLight.toString() });
            await invoke('save_setting', { key: 'weightMedium', value: weightMedium.toString() });
            await invoke('save_setting', { key: 'weightHeavy', value: weightHeavy.toString() });
            await invoke('save_setting', { key: 'focusTimerMinutes', value: focusTimer.toString() });

            // Dispara um evento global informando os listeners do app que as configs (especialmente a água) atualizaram.
            await emit('settings-updated');

            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 3000);
        } catch (error) {
            console.error("Erro ao salvar:", error);
            // Em vez de alert, idealmente seria um toast. Mantendo console.error pro usuário por hora.
        } finally {
            setIsSaving(false);
        }
    };

    // -------------------------------------------------------------------------------------------------
    // BACKUP E RESTAURAÇÃO NATIVA
    // -------------------------------------------------------------------------------------------------
    const handleExport = async () => {
        setIsBackingUp(true);
        try {
            // Abre o "Salvar Como" nativo do SO
            const destPath = await save({
                title: 'Salvar Arquivo de Backup do Lumina',
                defaultPath: 'lumina_backup.db',
                filters: [{
                    name: 'Banco de Dados SQLite',
                    extensions: ['db']
                }]
            });

            // Se o usuário não cancelar a janela de seleção
            if (destPath) {
                const result = await invoke<string>('export_backup', { destPath });
                alert(result); // Mensagem de sucesso
            }
        } catch (error) {
            console.error("Erro Export:", error);
            alert(`Falha ao exportar o banco de dados:\n${error}`);
        } finally {
            setIsBackingUp(false);
        }
    };

    const handleImport = async () => {
        setIsBackingUp(true);
        try {
            // Abre o Picker de "Abrir Arquivo" nativo do SO
            const sourcePath = await open({
                title: 'Restaurar Backup Anterior',
                multiple: false,
                directory: false,
                filters: [{
                    name: 'Banco de Dados SQLite',
                    extensions: ['db']
                }]
            });

            // sourcePath pode vir nulo ou array (se multiline), pegamos a string única
            if (sourcePath && typeof sourcePath === 'string') {
                const confirmImport = confirm("ATENÇÃO: Este procedimento irá substituir TODOS os seus cadernos, jornadas e configurações atuais pelos dados do arquivo de backup.\n\nDeseja prosseguir?");
                if (confirmImport) {
                    const result = await invoke<string>('import_backup', { sourcePath });
                    alert(result);
                    window.location.reload(); // Hard refresh para puxar do SQLite Injetado
                }
            }
        } catch (error) {
            console.error("Erro Import:", error);
            alert(`Falha cataclísmica ao tentar injetar a base de dados antiga:\n${error}`);
        } finally {
            setIsBackingUp(false);
        }
    };

    return (
        <div className="max-w-3xl mx-auto w-full flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* Cabeçalho */}
            <div className="flex items-center gap-3 border-b border-emerald-900/30 pb-4">
                <div className="p-2 bg-emerald-500/10 rounded-xl">
                    <SettingsIcon className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                    <h2 className="text-xl font-medium text-emerald-50">Configurações Globais</h2>
                    <p className="text-sm text-emerald-500/60">Ajuste seus hábitos e parâmetros do sistema.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Seção Hábitos & Foco */}
                <div className="glass-panel p-6 rounded-2xl flex flex-col gap-6">
                    <div className="flex items-center gap-2 text-emerald-300">
                        <Droplet className="w-5 h-5" />
                        <h3 className="font-medium text-lg">Hábitos</h3>
                    </div>

                    <div className="flex flex-col gap-2">
                        <label className="text-sm text-emerald-500/80 font-medium">Meta Diária de Água (copos)</label>
                        <input
                            type="number"
                            min="1"
                            max="20"
                            value={waterGoal}
                            onChange={(e) => setWaterGoal(Number(e.target.value))}
                            className="bg-black/40 border border-emerald-900/30 rounded-xl px-4 py-3 text-emerald-50 focus:outline-none focus:border-emerald-500/50 transition-colors"
                        />
                        <span className="text-xs text-emerald-500/50">Cada copo representa aproximadamente 250ml.</span>
                    </div>

                    <div className="flex items-center gap-2 text-emerald-300 mt-2">
                        <Clock className="w-5 h-5" />
                        <h3 className="font-medium text-lg">Foco</h3>
                    </div>

                    <div className="flex flex-col gap-2">
                        <label className="text-sm text-emerald-500/80 font-medium">Tempo do Cronômetro (minutos)</label>
                        <input
                            type="number"
                            min="1"
                            max="120"
                            value={focusTimer}
                            onChange={(e) => setFocusTimer(Number(e.target.value))}
                            className="bg-black/40 border border-emerald-900/30 rounded-xl px-4 py-3 text-emerald-50 focus:outline-none focus:border-emerald-500/50 transition-colors"
                        />
                        <span className="text-xs text-emerald-500/50">Duração da sessão de foco na Pílula.</span>
                    </div>
                </div>

                {/* Seção Tarefas */}
                <div className="glass-panel p-6 rounded-2xl flex flex-col gap-6">
                    <div className="flex items-center gap-2 text-emerald-300">
                        <Dumbbell className="w-5 h-5" />
                        <h3 className="font-medium text-lg">Pesos de Tarefa</h3>
                    </div>

                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between gap-4">
                            <label className="text-sm text-emerald-500/80 font-medium w-1/3">Leve</label>
                            <input
                                type="number"
                                value={weightLight}
                                onChange={(e) => setWeightLight(Number(e.target.value))}
                                className="w-2/3 bg-black/40 border border-emerald-900/30 rounded-xl px-4 py-2 text-emerald-50 focus:outline-none focus:border-emerald-500/50 transition-colors"
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <label className="text-sm text-emerald-500/80 font-medium w-1/3">Média</label>
                            <input
                                type="number"
                                value={weightMedium}
                                onChange={(e) => setWeightMedium(Number(e.target.value))}
                                className="w-2/3 bg-black/40 border border-emerald-900/30 rounded-xl px-4 py-2 text-emerald-50 focus:outline-none focus:border-emerald-500/50 transition-colors"
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <label className="text-sm text-emerald-500/80 font-medium w-1/3">Densa</label>
                            <input
                                type="number"
                                value={weightHeavy}
                                onChange={(e) => setWeightHeavy(Number(e.target.value))}
                                className="w-2/3 bg-black/40 border border-emerald-900/30 rounded-xl px-4 py-2 text-emerald-50 focus:outline-none focus:border-emerald-500/50 transition-colors"
                            />
                        </div>
                    </div>
                </div>

            </div>

            {/* Nova Seção: Segurança & Dados (Full Width) */}
            <div className="glass-panel p-6 rounded-2xl flex flex-col gap-6 w-full border border-emerald-500/10">
                <div className="flex items-center gap-2 text-emerald-300">
                    <ShieldCheck className="w-5 h-5" />
                    <h3 className="font-medium text-lg">Segurança & Backup</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-3 p-4 bg-black/20 rounded-xl border border-dashed border-emerald-900/30">
                        <div className="flex flex-col">
                            <h4 className="font-medium text-emerald-50">Exportar Cofre</h4>
                            <p className="text-xs text-emerald-500/60 mt-1">Cria uma cópia física e perfeitamente íntegra da sua base de dados offline (SQLite) para você guardar no pendrive ou nuvem.</p>
                        </div>
                        <button
                            onClick={handleExport}
                            disabled={isBackingUp}
                            className="flex items-center justify-center w-full gap-2 px-4 py-2 bg-emerald-900/40 hover:bg-emerald-800/60 text-emerald-400 font-medium rounded-lg transition-all border border-emerald-800/30 disabled:opacity-50"
                        >
                            <DownloadCloud size={16} />
                            Exportar `.db`
                        </button>
                    </div>

                    <div className="flex flex-col gap-3 p-4 bg-black/20 rounded-xl border border-dashed border-rose-900/30">
                        <div className="flex flex-col">
                            <h4 className="font-medium text-rose-100">Restaurar Cofre Oculto</h4>
                            <p className="text-xs text-rose-500/60 mt-1">Substitui todo o seu histórico atual pelo arquivo de Backup provido. Risco de Sobrescrita Permanente. Use com sabedoria.</p>
                        </div>
                        <button
                            onClick={handleImport}
                            disabled={isBackingUp}
                            className="flex items-center justify-center w-full gap-2 px-4 py-2 bg-rose-950/40 hover:bg-rose-900/60 text-rose-400 font-medium rounded-lg transition-all border border-rose-900/30 disabled:opacity-50"
                        >
                            <UploadCloud size={16} />
                            Injetar Backup
                        </button>
                    </div>
                </div>
            </div>

            {/* Botões de Ação */}
            <div className="flex justify-end pt-4 border-t border-emerald-900/30 pb-10">
                <button
                    onClick={handleSave}
                    disabled={isSaving || showSuccess}
                    className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium transition-all shadow-lg ${showSuccess
                        ? 'bg-emerald-500 border border-emerald-400 text-emerald-950 shadow-[0_0_20px_rgba(52,211,153,0.4)]'
                        : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-transparent'
                        } disabled:opacity-50`}
                >
                    <Save size={18} />
                    {showSuccess ? 'Salvo!' : isSaving ? 'Salvando...' : 'Salvar Alterações'}
                </button>
            </div>

        </div>
    );
}
