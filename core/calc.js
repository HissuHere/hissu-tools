// A small calculator. It reads the text itself and never runs it as code.
const FUNCTIONS = {
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    ln: Math.log, log: Math.log10, exp: Math.exp, min: Math.min, max: Math.max, pow: Math.pow,
};
const CONSTANTS = {pi: Math.PI, e: Math.E};
const MAX_LENGTH = 200;
const MAX_DEPTH = 40;

function tokens(text) {
    const list = [];
    const pattern = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([a-z]+)|([-+*/^%!(),×÷−]))/giy;
    let rest = 0;
    for (let match; (match = pattern.exec(text));) {
        rest = pattern.lastIndex;
        if (match[1] !== undefined)
            list.push({type: 'num', value: Number(match[1])});
        else if (match[2] !== undefined)
            list.push({type: 'name', value: match[2].toLowerCase()});
        else
            list.push({type: 'op', value: {'×': '*', '÷': '/', '−': '-'}[match[3]] ?? match[3]});
    }
    if (text.slice(rest).trim())
        throw new Error('unknown');
    return list;
}

class Parser {
    constructor(list) {
        this.list = list;
        this.at = 0;
        this.depth = 0;
    }

    peek(offset = 0) {
        return this.list[this.at + offset];
    }

    isOp(value, offset = 0) {
        const t = this.peek(offset);
        return t?.type === 'op' && t.value === value;
    }

    take() {
        return this.list[this.at++];
    }

    expect(value) {
        if (!this.isOp(value))
            throw new Error(`expected ${value}`);
        this.at++;
    }

    // Something a value can start with.
    startsValue(offset) {
        const t = this.peek(offset);
        if (t?.type === 'name' && t.value === 'of')
            return false;
        return !!t && (t.type !== 'op' || t.value === '(' || t.value === '-' || t.value === '+');
    }

    parse() {
        const value = this.sum();
        if (this.at !== this.list.length)
            throw new Error('unexpected');
        return value;
    }

    sum() {
        let value = this.product();
        while (this.isOp('+') || this.isOp('-'))
            value = this.take().value === '+' ? value + this.product() : value - this.product();
        return value;
    }

    product() {
        let value = this.unary();
        for (;;) {
            if (this.isOp('*') || this.isOp('/') || this.isOp('%')) {
                const op = this.take().value;
                const right = this.unary();
                value = op === '*' ? value * right : op === '/' ? value / right : value % right;
            } else if (this.peek()?.type === 'name' && this.peek().value === 'of') {
                this.at++; // "10% of 50"
                value *= this.unary();
            } else {
                return value;
            }
        }
    }

    unary() {
        if (this.isOp('-') || this.isOp('+'))
            return this.take().value === '-' ? -this.unary() : this.unary();
        if (++this.depth > MAX_DEPTH)
            throw new Error('too deep');
        const value = this.power();
        this.depth--;
        return value;
    }

    power() {
        const base = this.postfix();
        if (this.isOp('^')) {
            this.at++;
            return Math.pow(base, this.unary());
        }
        return base;
    }

    postfix() {
        let value = this.primary();
        for (;;) {
            if (this.isOp('!')) {
                this.at++;
                value = factorial(value);
            } else if (this.isOp('%') && !this.startsValue(1)) {
                this.at++; // a percentage, as in 15%
                value /= 100;
            } else {
                return value;
            }
        }
    }

    primary() {
        const t = this.take();
        if (!t)
            throw new Error('unfinished');
        if (t.type === 'num')
            return t.value;
        if (t.type === 'op' && t.value === '(') {
            if (++this.depth > MAX_DEPTH)
                throw new Error('too deep');
            const value = this.sum();
            this.expect(')');
            this.depth--;
            return value;
        }
        if (t.type === 'name' && Object.hasOwn(CONSTANTS, t.value))
            return CONSTANTS[t.value];
        if (t.type === 'name' && Object.hasOwn(FUNCTIONS, t.value)) {
            this.expect('(');
            const args = [this.sum()];
            while (this.isOp(',')) {
                this.at++;
                args.push(this.sum());
            }
            this.expect(')');
            return FUNCTIONS[t.value](...args);
        }
        throw new Error('unknown');
    }
}

function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170)
        throw new Error('factorial');
    let result = 1;
    for (let i = 2; i <= n; i++)
        result *= i;
    return result;
}

// The answer as text, or null when the text is not a sum. A lone number is not a sum.
export function calculate(text) {
    text = String(text ?? '').trim();
    if (!text || text.length > MAX_LENGTH || /^[\d.]+$/.test(text))
        return null;
    try {
        const value = new Parser(tokens(text)).parse();
        if (typeof value !== 'number' || !Number.isFinite(value))
            return null;
        const answer = String(Number(value.toPrecision(12)));
        return answer === text ? null : answer;
    } catch {
        return null;
    }
}
