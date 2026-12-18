try {
  if (localStorage.getItem('notula-tema') === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
} catch {
  // Abaikan jika penyimpanan lokal tidak tersedia
}
