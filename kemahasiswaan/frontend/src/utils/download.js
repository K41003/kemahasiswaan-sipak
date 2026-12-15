import api from '../api/client.js';

// Dokumen privat: diunduh lewat API dengan token, lalu disimpan lewat blob
export async function downloadDocument(submissionId, doc) {
  try {
    const res = await api.get(`/submissions/${submissionId}/documents/${doc.id}/download`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.originalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch {
    throw new Error('Gagal mengunduh dokumen.');
  }
}
