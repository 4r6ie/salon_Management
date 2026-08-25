const PH_OFFSET = 8 * 60 * 60 * 1000;

export function getPHDate() {
    return new Date(Date.now() + PH_OFFSET);
}

export function getPHHours() {
    return getPHDate().getUTCHours();
}

export function getPHDateString() {
    const d = getPHDate();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${d.getUTCFullYear()}-${month}-${day}`;
}

export function getGreeting(firstName) {
    const hour = getPHHours();
    if (hour < 12) {
        return `Good morning, ${firstName}!`;
    } else if (hour < 18) {
        return `Good afternoon, ${firstName}!`;
    } else {
        return `Good evening, ${firstName}!`;
    }
}