const release = Object.freeze({ title: "JPL Poker", version: "2026.12.2" })

for (const footer of document.querySelectorAll('[data-release-version]')) {
  footer.textContent = release.title + ' · v' + release.version
}
