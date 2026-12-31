import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const hotModules = import.meta.glob('./**/*.hot.ts', { query: '?raw', import: 'default', eager: true })

const allocations = new Map<ts.SyntaxKind, string>([
  [ts.SyntaxKind.NewExpression, 'new'],
  [ts.SyntaxKind.ObjectLiteralExpression, 'object literal'],
  [ts.SyntaxKind.ArrayLiteralExpression, 'array literal'],
  [ts.SyntaxKind.ArrowFunction, 'closure'],
  [ts.SyntaxKind.FunctionExpression, 'closure'],
  [ts.SyntaxKind.ClassExpression, 'class'],
  [ts.SyntaxKind.FunctionDeclaration, 'nested function'],
  [ts.SyntaxKind.ClassDeclaration, 'nested class'],
  [ts.SyntaxKind.TemplateExpression, 'template string'],
  [ts.SyntaxKind.SpreadElement, 'spread copy'],
])

function allocationOffences(name: string, text: string) {
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.ES2022, true)
  const found: string[] = []
  const visit = (node: ts.Node, inFunction: boolean) => {
    const kind = inFunction ? allocations.get(node.kind) : undefined
    if (kind) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
      found.push(`${name}:${line + 1} ${kind}`)
    }
    const childrenInFunction = inFunction || ts.isFunctionLike(node)
    ts.forEachChild(node, (child) => visit(child, childrenInFunction))
  }
  visit(source, false)
  return found
}

describe('frame-path modules', () => {
  it('keeps the per-frame modules named .hot.ts', () => {
    expect(Object.keys(hotModules)).toContain('./voxelParticles.hot.ts')
    expect(Object.keys(hotModules)).toContain('./atmosphere.hot.ts')
    expect(Object.keys(hotModules)).toEqual(expect.arrayContaining([
      './games/cemetery/gameplay/cemeteryGhosts.hot.ts',
      './games/cemetery/rendering/cemeteryStage.hot.ts',
      './games/cemetery/rendering/cemeterySpiritStage.hot.ts',
      './gokuPlayer.hot.ts',
      './harryPlayer.hot.ts',
      './characterPreview.hot.ts',
      './clubAvatars.hot.ts',
    ]))
  })

  it('allocates nothing inside a .hot.ts function, so the frame loop makes no garbage', () => {
    const offences = Object.entries(hotModules).flatMap(([name, text]) => allocationOffences(name, String(text)))
    expect(offences).toEqual([])
  })

  it('flags every banned allocation inside functions and allows module-scope setup', () => {
    const snippet = [
      'const arr = [1, 2]',
      'const obj = { a: 1 }',
      'const fn = () => 1',
      'export function ok() { return 1 }',
      'function hot() {',
      '  const e = new Error()',
      '  const o = { a: 1 }',
      '  const a = [1]',
      '  const arrow = () => 1',
      '  const expr = function () { return 1 }',
      '  function nested() { return 1 }',
      '  const anon = class {}',
      '  class Nested {}',
      '  const tpl = `a${1}`',
      '  const spread = Math.max(...arr)',
      '  void spread',
      '}',
    ].join('\n')
    const offences = allocationOffences('synthetic.hot.ts', snippet)
    const reasons = offences.map((offence) => offence.replace(/^synthetic\.hot\.ts:\d+ /, ''))
    expect(reasons).toEqual([
      'new',
      'object literal',
      'array literal',
      'closure',
      'closure',
      'nested function',
      'class',
      'nested class',
      'template string',
      'spread copy',
    ])
    expect(offences.every((offence) => offence.startsWith('synthetic.hot.ts:'))).toBe(true)
    expect(offences.some((offence) => /:[1-4]\b/.test(offence))).toBe(false)
  })
})
