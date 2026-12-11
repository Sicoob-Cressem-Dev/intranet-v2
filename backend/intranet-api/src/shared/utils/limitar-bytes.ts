export function limitar(value: string, max: number): string {
    let result = "";
    let bytes = 0;
    for (const char of value) {
        bytes += Buffer.byteLength(char, "utf8");
        if (bytes > max)
            break;
        result += char;
    }
    return result;
}
