import { useMemo, useState } from 'react';

import { BLOCKS, LEVELS, RULES_BY_LEVEL } from '../../domain/catalog';

export function RulesGuideView() {
  const [blockFilter, setBlockFilter] = useState(1);
  const levelsInBlock = useMemo(() => LEVELS.filter((l) => l.block === blockFilter), [blockFilter]);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-xl border-2 border-sky-300">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
          📖 Cuaderno Oficial de Ortografía RAE
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Consulta la norma y los ejemplos de cualquiera de las 53 islas antes de zarpar.
        </p>

        <div className="flex flex-wrap gap-2 mt-4">
          {BLOCKS.map((b) => (
            <button
              key={b.id}
              onClick={() => setBlockFilter(b.id)}
              className={`px-3.5 py-2 rounded-xl font-black text-xs transition ${
                blockFilter === b.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {levelsInBlock.map((lvl) => {
          const info = RULES_BY_LEVEL[lvl.id] || RULES_BY_LEVEL[1];
          return (
            <div
              key={lvl.id}
              className="bg-white rounded-2xl p-5 shadow-md border border-slate-200 space-y-2"
            >
              <h3 className="font-black text-base text-sky-900">{lvl.title}</h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{info.summary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {info.examples.map((ex, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-xs font-extrabold text-sky-900"
                  >
                    {ex}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
