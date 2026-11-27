class Cleaner {
    static int(data) {
        const num = parseInt(data);
        return isNaN(num) || num < 0 ? 0 : num;
    }

    static uint(data) {
        const num = parseInt(data);
        return isNaN(num) ? 0 : num;
    }

    static str(data) {
        if (data === null || data === undefined) {
            return '';
        }
        // Удаляем HTML-теги
        let clean = String(data).replace(/<[^>]*>/g, '');
        // Удаляем крайние пробелы
        clean = clean.trim();
        return clean;
    }

    static quote(data) {
        const clean = Cleaner.str(data);
        const escaped = clean.replace(/'/g, "\\'");
        return `'${escaped}'`;
    }
}

module.exports = Cleaner;