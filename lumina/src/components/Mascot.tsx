import { useState, useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';

export function Mascot() {
    const [isHappy, setIsHappy] = useState(false);

    useEffect(() => {
        const unlisten = listen('water-drank', () => {
            setIsHappy(true);
            setTimeout(() => setIsHappy(false), 600);
        });

        return () => {
            unlisten.then(f => f());
        };
    }, []);

    return (
        // O contêiner principal do mascote encapsulando tamanho e animação.
        <div className={`w-24 h-24 mb-1 relative flex justify-center items-center drop-shadow-lg cursor-pointer group ${isHappy ? 'mascot-happy' : 'mascot-breathe'}`}>

            {/* Luzinha que acompanha o mascote (sombra / reflexo no fundo) */}
            <div className={`absolute inset-0 blur-xl rounded-full transition-all group-hover:bg-emerald-400/30 ${isHappy ? 'bg-emerald-300/40' : 'bg-emerald-400/10'}`} />

            {/* O SVG Inline: A vantagem de SVG inline (em vez de usar <img> com um arquivo externo) 
          é que podemos manipular CADA pedaço dele usando as classes do próprio Tailwind (ex: fillColor, animações css internas). */}
            <svg
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="relative z-10 w-full h-full drop-shadow-lg"
            >
                {/* Folhinha Flutuante ajustada para ficar conectada à cabeça */}
                <path d="M 50 28 C 50 28, 60 15, 66 22 C 66 22, 58 30, 50 28 Z" fill="#34D399" className="animate-float" />

                {/* Corpo gordinho e translúcido (Nosso espírito guardião!). Usa os tons de matcha. */}
                <path
                    d="M30 60 C30 30, 70 30, 70 60 C75 80, 60 90, 50 90 C40 90, 25 80, 30 60 Z"
                    fill="url(#bodyGradient)"
                />

                {/* Olhos e Bochechas */}
                {isHappy ? (
                    // Olhos felizes em formato de ^ ^
                    <>
                        <path d="M40 49 Q42 45 44 49" stroke="#064E3B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                        <path d="M56 49 Q58 45 60 49" stroke="#064E3B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                    </>
                ) : (
                    // Olhos normais circulares
                    <>
                        <circle cx="42" cy="50" r="3" fill="#064E3B" /> {/* Olho Esquerdo */}
                        <circle cx="58" cy="50" r="3" fill="#064E3B" /> {/* Olho Direito */}
                    </>
                )}

                {/* Note a opacidade (opacity="0.6"). Em svg inline passamos como atributo raiz ou classe tailwind. */}
                <ellipse cx="35" cy="55" rx="4" ry="2" fill="#34D399" opacity={isHappy ? "0.9" : "0.6"} /> {/* Bochecha Esquerda */}
                <ellipse cx="65" cy="55" rx="4" ry="2" fill="#34D399" opacity={isHappy ? "0.9" : "0.6"} /> {/* Bochecha Direita */}

                {/* Sorriso muito discreto do espírito (uma curvinha suave) e bocarra aberta quando feliz */}
                {isHappy ? (
                    <path d="M48 56 Q50 62 52 56 Z" fill="#064E3B" stroke="#064E3B" strokeWidth="1.5" strokeLinecap="round" />
                ) : (
                    <path d="M48 56 Q50 58 52 56" stroke="#064E3B" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                )}

                {/* Definições de Gradientes SVG. Estas tags <defs> ensinam o navegador a preencher o corpo com um degradê. */}
                <defs>
                    <linearGradient id="bodyGradient" x1="50" y1="30" x2="50" y2="90" gradientUnits="userSpaceOnUse">
                        <stop stopColor={isHappy ? "#A5F3FC" : "#D1FAE5"} style={{ transition: 'stop-color 0.5s' }} /> {/* Topo ciano claro quando feliz */}
                        <stop offset="1" stopColor={isHappy ? "#06B6D4" : "#6EE7B7"} style={{ transition: 'stop-color 0.5s' }} /> {/* Fundo ciano marcante quando feliz */}
                    </linearGradient>
                </defs>
            </svg>
        </div>
    );
}
