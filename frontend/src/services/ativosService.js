import api from './api';

export const ativosService = {
  // Categorias
  getCategorias: () => api.get('/ativos/categorias'),
  createCategoria: (data) => api.post('/ativos/categorias', data),
  updateCategoria: (id, data) => api.put(`/ativos/categorias/${id}`, data),
  deleteCategoria: (id) => api.delete(`/ativos/categorias/${id}`),

  // Tipos Aquisição
  getTiposAquisicao: () => api.get('/ativos/tipos-aquisicao'),
  createTipoAquisicao: (data) => api.post('/ativos/tipos-aquisicao', data),
  updateTipoAquisicao: (id, data) => api.put(`/ativos/tipos-aquisicao/${id}`, data),
  deleteTipoAquisicao: (id) => api.delete(`/ativos/tipos-aquisicao/${id}`),

  // Ativos
  getAtivos: () => api.get('/ativos/ativos'),
  createAtivo: (data) => api.post('/ativos/ativos', data),
  updateAtivo: (id, data) => api.put(`/ativos/ativos/${id}`, data),
  uploadNotaFiscal: (id, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/ativos/ativos/${id}/upload-nota`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  concluirPreventiva: (id, data) => api.post(`/ativos/ativos/${id}/concluir-preventiva`, data),

  // Manutenções
  getManutencoes: () => api.get('/ativos/manutencoes'),
  createManutencao: (data) => api.post('/ativos/manutencoes', data),
  updateManutencao: (id, data) => api.put(`/ativos/manutencoes/${id}`, data),
  uploadManutencaoFile: (id, tipo, file) => {
    const formData = new FormData();
    formData.append('tipo', tipo);
    formData.append('file', file);
    return api.post(`/ativos/manutencoes/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  }
};
