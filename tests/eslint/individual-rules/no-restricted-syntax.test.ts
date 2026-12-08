import { test } from "node:test";
import { lintSyntaxRestriction } from "../../harness/lint-adapter.ts";
import { assertDiagnosticsMatch } from "../../harness/diagnostics.ts";

void test("a call with a computed property name is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "CallExpression[callee.type='MemberExpression'][callee.computed=true][callee.property.type!='Literal']",
        "export function f(o: Record<string, () => void>, k: string): void {\n    o[k]?.();\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 2,
            column: 5,
            text: "o[k]?.()",
            message:
                "Computed call target is unresolvable. Use a Map/record of named functions and call the looked-up value explicitly.",
        },
    ]);
});

void test("a call with a literal property is allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "CallExpression[callee.type='MemberExpression'][callee.computed=true][callee.property.type!='Literal']",
        'export function f(o: Record<string, () => void>): void { o["run"]?.(); }',
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("a dynamic import is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ImportExpression",
        "export async function f(s: string): Promise<unknown> {\n    return import(s);\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 2,
            column: 12,
            text: "import(s)",
            message: "Dynamic import() is unresolvable. Use a static import.",
        },
    ]);
});

void test("a static import is allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ImportExpression",
        'import { f } from "./clean.ts"; f();',
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("a wildcard re-export is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ExportAllDeclaration",
        'export * from "./clean.ts";\n',
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 1,
            column: 1,
            text: 'export * from "./clean.ts";',
            message:
                "Barrel re-exports hide real dependency edges and cause cycles. Import from the defining file.",
        },
    ]);
});

void test("a direct import is allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ExportAllDeclaration",
        'import { f } from "./clean.ts"; f();',
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("a named re-export is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ExportNamedDeclaration[source]",
        'export { f } from "./clean.ts";\n',
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 1,
            column: 1,
            text: 'export { f } from "./clean.ts";',
            message:
                "Re-exports hide real dependency edges. Import from the defining file.",
        },
    ]);
});

void test("a local export is allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ExportNamedDeclaration[source]",
        "const f = 1; export { f };",
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("Reflect member access is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "MemberExpression[object.name='Reflect']",
        "export function f(): unknown {\n    return Reflect.ownKeys({});\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 2,
            column: 12,
            text: "Reflect.ownKeys",
            message:
                "Reflect enables indirect calls the graph cannot follow. Call the function directly.",
        },
    ]);
});

void test("Object member access is allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "MemberExpression[object.name='Reflect']",
        "export function f(): string[] { return Object.keys({}); }",
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("a side-effect import is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ImportDeclaration[specifiers.length=0]",
        'import "./clean.ts";\n',
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 1,
            column: 1,
            text: 'import "./clean.ts";',
            message:
                "Side-effect imports create a dependency that no named reference records. Import a named export and use it.",
        },
    ]);
});

void test("an import with an empty binding list is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ImportDeclaration[specifiers.length=0]",
        'import {} from "./clean.ts";\n',
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 1,
            column: 1,
            text: 'import {} from "./clean.ts";',
            message:
                "Side-effect imports create a dependency that no named reference records. Import a named export and use it.",
        },
    ]);
});

void test("an import with a binding is allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "ImportDeclaration[specifiers.length=0]",
        'import { f } from "./clean.ts"; f();',
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("function overload signatures are reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "TSDeclareFunction",
        "export function f(a: string): string;\nexport function f(a: number): number;\nexport function f(a: string | number): string | number {\n    return a;\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 1,
            column: 8,
            text: "function f(a: string): string;",
            message:
                "Overloads give one name several declarations. Use a union type, a generic, or separate named functions.",
        },
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 2,
            column: 8,
            text: "function f(a: number): number;",
            message:
                "Overloads give one name several declarations. Use a union type, a generic, or separate named functions.",
        },
    ]);
});

void test("a function with one implementation is allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "TSDeclareFunction",
        "export function f(a: string | number): string | number {\n    return a;\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("method overload signatures are reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "MethodDefinition > TSEmptyBodyFunctionExpression",
        "export class C {\n    m(a: string): string;\n    m(a: number): number;\n    m(a: string | number): string | number {\n        return a;\n    }\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 2,
            column: 6,
            text: "(a: string): string;",
            message:
                "Overloads give one name several declarations. Use a union type, a generic, or separate named methods.",
        },
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 3,
            column: 6,
            text: "(a: number): number;",
            message:
                "Overloads give one name several declarations. Use a union type, a generic, or separate named methods.",
        },
    ]);
});

void test("constructor overload signatures are reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "MethodDefinition > TSEmptyBodyFunctionExpression",
        "export class C {\n    constructor(a: string);\n    constructor(a: number);\n    constructor(a: string | number) {\n        void a;\n    }\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 2,
            column: 16,
            text: "(a: string);",
            message:
                "Overloads give one name several declarations. Use a union type, a generic, or separate named methods.",
        },
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 3,
            column: 16,
            text: "(a: number);",
            message:
                "Overloads give one name several declarations. Use a union type, a generic, or separate named methods.",
        },
    ]);
});

void test("an implemented method and an abstract method are allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "MethodDefinition > TSEmptyBodyFunctionExpression",
        "export abstract class C {\n    abstract n(): void;\n    m(a: string | number): string | number {\n        return a;\n    }\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, []);
});

void test("a type predicate is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "TSTypePredicate",
        'export function isString(x: unknown): x is string {\n    return typeof x === "string";\n}\n',
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 1,
            column: 39,
            text: "x is string",
            message:
                "A type predicate is an unchecked claim, like a type assertion. Narrow inline with typeof, in, or a discriminant, or document the exception with a described eslint-disable.",
        },
    ]);
});

void test("an assertion function is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "TSTypePredicate",
        "export function assertString(x: unknown): asserts x is string {\n    void x;\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 1,
            column: 43,
            text: "asserts x is string",
            message:
                "A type predicate is an unchecked claim, like a type assertion. Narrow inline with typeof, in, or a discriminant, or document the exception with a described eslint-disable.",
        },
    ]);
});

void test("a this predicate is reported", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "TSTypePredicate",
        "export class C {\n    isC(): this is C {\n        return true;\n    }\n}\n",
    );
    assertDiagnosticsMatch(diagnostics, [
        {
            id: "no-restricted-syntax",
            severity: 2,
            line: 2,
            column: 12,
            text: "this is C",
            message:
                "A type predicate is an unchecked claim, like a type assertion. Narrow inline with typeof, in, or a discriminant, or document the exception with a described eslint-disable.",
        },
    ]);
});

void test("an inline typeof narrowing and a boolean return are allowed", async () => {
    const diagnostics = await lintSyntaxRestriction(
        "TSTypePredicate",
        'export function f(x: unknown): boolean {\n    return typeof x === "string";\n}\nexport function g(x: unknown): number {\n    if (typeof x === "number") {\n        return x;\n    }\n    return 0;\n}\n',
    );
    assertDiagnosticsMatch(diagnostics, []);
});
