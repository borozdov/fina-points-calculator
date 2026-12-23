export async function syncNativeChrome(theme) {
    const plugins = window.Capacitor?.Plugins;
    const light = theme === 'light';
    try {
        await plugins?.SystemBars?.setStyle({ style: light ? 'LIGHT' : 'DARK' });
        await plugins?.FinaChrome?.setCanvas({ light });
    } catch { /* В старых версиях оболочки цвет задаёт система. */ }
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = String(reader.result || '');
            resolve(dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl);
        };
        reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
        reader.readAsDataURL(blob);
    });
}

export async function nativeShare(blob, text, fileName = 'fina-result.png') {
    const plugins = window.Capacitor?.Plugins || {};
    const Share = plugins.Share;
    const Filesystem = plugins.Filesystem;

    if (!Share?.share) throw new Error('Native Share plugin is not available');
    if (!Filesystem?.writeFile) {
        await Share.share({
            title: 'FINA Points',
            text,
            dialogTitle: 'Поделиться результатом'
        });
        return;
    }

    const path = `share/${fileName}`;
    const data = await blobToBase64(blob);
    const written = await Filesystem.writeFile({
        path,
        data,
        directory: 'CACHE',
        recursive: true
    });
    const uri = written?.uri || (await Filesystem.getUri({ path, directory: 'CACHE' })).uri;

    await Share.share({
        title: 'FINA Points',
        text,
        files: [uri],
        dialogTitle: 'Поделиться результатом'
    });
}
