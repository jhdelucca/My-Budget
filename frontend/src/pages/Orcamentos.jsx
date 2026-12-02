import { useEffect, useState } from 'react';
import api from '../api/client';
import Modal from '../components/Modal';
import { brl, MESES, nomeMes } from '../utils/format';

const hoje = new Date();
const mesAtual = String(hoje.getMonth() + 1).padStart(2, '0');
const anoAtual = String(hoje.getFullYear());

// Mês anterior (para pré-selecionar como origem na replicação).
const dAnt = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
const mesAnterior = String(dAnt.getMonth() + 1).padStart(2, '0');
const anoAnterior = String(dAnt.getFullYear());

const anos = [Number(anoAtual) - 1, Number(anoAtual), Number(anoAtual) + 1].map(String);

const vazio = { nome_categoria: '', limite_mensal: '', mes: mesAtual, ano: anoAtual };

export default function Orcamentos() {
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);

  // Modal de criar/editar/duplicar
  const [aberto, setAberto] = useState(false);
  const [tituloForm, setTituloForm] = useState('Novo orçamento');
  const [form, setForm] = useState(vazio);
  const [editId, setEditId] = useState(null);
  const [erro, setErro] = useState('');

  // Modal de replicar mês inteiro
  const [repAberto, setRepAberto] = useState(false);
  const [repForm, setRepForm] = useState({
    origemMes: mesAnterior,
    origemAno: anoAnterior,
    destinoMes: mesAtual,
    destinoAno: anoAtual,
  });
  const [repErro, setRepErro] = useState('');
  const [repSalvando, setRepSalvando] = useState(false);

  async function carregar() {
    setCarregando(true);
    const { data } = await api.get('/orcamentos');
    setLista(data);
    setCarregando(false);
  }

  useEffect(() => {
    carregar();
  }, []);

  function abrirNovo() {
    setForm(vazio);
    setEditId(null);
    setTituloForm('Novo orçamento');
    setErro('');
    setAberto(true);
  }

  function abrirEdicao(o) {
    setForm({
      nome_categoria: o.nome_categoria,
      limite_mensal: o.limite_mensal,
      mes: o.mes,
      ano: o.ano,
    });
    setEditId(o.id);
    setTituloForm('Editar orçamento');
    setErro('');
    setAberto(true);
  }

  // Duplicar: copia categoria + limite, mas com o mês ATUAL pré-selecionado e sem id (cria novo).
  function abrirDuplicar(o) {
    setForm({
      nome_categoria: o.nome_categoria,
      limite_mensal: o.limite_mensal,
      mes: mesAtual,
      ano: anoAtual,
    });
    setEditId(null);
    setTituloForm('Duplicar orçamento');
    setErro('');
    setAberto(true);
  }

  function onChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    try {
      if (editId) {
        await api.put(`/orcamentos/${editId}`, form);
      } else {
        await api.post('/orcamentos', form);
      }
      setAberto(false);
      carregar();
    } catch (err) {
      setErro(err.response?.data?.error || 'Erro ao salvar.');
    }
  }

  async function excluir(id) {
    if (!confirm('Excluir este orçamento? Os gastos vinculados também serão removidos.')) return;
    await api.delete(`/orcamentos/${id}`);
    carregar();
  }

  function onRepChange(e) {
    setRepForm({ ...repForm, [e.target.name]: e.target.value });
  }

  // Replica todos os orçamentos de um mês/ano para outro (pulando categorias que já existem no destino).
  async function replicar(e) {
    e.preventDefault();
    setRepErro('');

    const origem = lista.filter(
      (o) => o.mes === repForm.origemMes && o.ano === repForm.origemAno
    );
    if (origem.length === 0) {
      setRepErro('Não há orçamentos no mês de origem selecionado.');
      return;
    }

    const jaExistem = new Set(
      lista
        .filter((o) => o.mes === repForm.destinoMes && o.ano === repForm.destinoAno)
        .map((o) => o.nome_categoria.toLowerCase())
    );
    const aCriar = origem.filter((o) => !jaExistem.has(o.nome_categoria.toLowerCase()));

    if (aCriar.length === 0) {
      setRepErro('Todas essas categorias já existem no mês de destino.');
      return;
    }

    setRepSalvando(true);
    try {
      for (const o of aCriar) {
        await api.post('/orcamentos', {
          nome_categoria: o.nome_categoria,
          limite_mensal: o.limite_mensal,
          mes: repForm.destinoMes,
          ano: repForm.destinoAno,
        });
      }
      setRepAberto(false);
      carregar();
    } catch (err) {
      setRepErro(err.response?.data?.error || 'Erro ao replicar.');
    } finally {
      setRepSalvando(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Orçamentos</h1>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => { setRepErro(''); setRepAberto(true); }}>
            ⧉ Replicar mês
          </button>
          <button className="btn-primary" onClick={abrirNovo}>
            + Novo orçamento
          </button>
        </div>
      </div>

      {carregando ? (
        <p className="text-slate-500 dark:text-slate-400">Carregando...</p>
      ) : lista.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum orçamento cadastrado ainda.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Período</th>
                <th className="px-4 py-3 text-right">Limite mensal</th>
                <th className="px-4 py-3 text-right">Gasto</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {lista.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                  <td className="px-4 py-3 font-medium">{o.nome_categoria}</td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                    {nomeMes(o.mes)}/{o.ano}
                  </td>
                  <td className="px-4 py-3 text-right">{brl(o.limite_mensal)}</td>
                  <td className="px-4 py-3 text-right">{brl(o.total_gasto)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button
                      className="mr-2 text-brand-600 hover:underline dark:text-brand-400"
                      onClick={() => abrirDuplicar(o)}
                    >
                      Duplicar
                    </button>
                    <button
                      className="mr-2 text-brand-600 hover:underline dark:text-brand-400"
                      onClick={() => abrirEdicao(o)}
                    >
                      Editar
                    </button>
                    <button className="text-red-600 hover:underline dark:text-red-400" onClick={() => excluir(o.id)}>
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal criar / editar / duplicar */}
      <Modal open={aberto} title={tituloForm} onClose={() => setAberto(false)}>
        <form onSubmit={salvar} className="space-y-4">
          {erro && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">
              {erro}
            </div>
          )}

          <div>
            <label className="label">Categoria</label>
            <input
              name="nome_categoria"
              className="input"
              placeholder="Ex: Alimentação, Transporte..."
              value={form.nome_categoria}
              onChange={onChange}
              required
            />
          </div>

          <div>
            <label className="label">Limite mensal (R$)</label>
            <input
              name="limite_mensal"
              type="number"
              step="0.01"
              min="0"
              className="input"
              value={form.limite_mensal}
              onChange={onChange}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Mês</label>
              <select name="mes" className="input" value={form.mes} onChange={onChange}>
                {MESES.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Ano</label>
              <input name="ano" className="input" value={form.ano} onChange={onChange} required />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setAberto(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Salvar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal replicar mês inteiro */}
      <Modal open={repAberto} title="Replicar orçamentos de um mês" onClose={() => setRepAberto(false)}>
        <form onSubmit={replicar} className="space-y-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Copia todos os orçamentos de um mês para outro (sem mexer no original). Categorias que já
            existirem no destino são ignoradas.
          </p>

          {repErro && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">
              {repErro}
            </div>
          )}

          <div>
            <p className="label">De (origem)</p>
            <div className="grid grid-cols-2 gap-3">
              <select name="origemMes" className="input" value={repForm.origemMes} onChange={onRepChange}>
                {MESES.map((m) => (
                  <option key={m.valor} value={m.valor}>{m.nome}</option>
                ))}
              </select>
              <select name="origemAno" className="input" value={repForm.origemAno} onChange={onRepChange}>
                {anos.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="label">Para (destino)</p>
            <div className="grid grid-cols-2 gap-3">
              <select name="destinoMes" className="input" value={repForm.destinoMes} onChange={onRepChange}>
                {MESES.map((m) => (
                  <option key={m.valor} value={m.valor}>{m.nome}</option>
                ))}
              </select>
              <select name="destinoAno" className="input" value={repForm.destinoAno} onChange={onRepChange}>
                {anos.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setRepAberto(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={repSalvando}>
              {repSalvando ? 'Replicando...' : 'Replicar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
