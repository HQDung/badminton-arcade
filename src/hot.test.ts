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
  })

  it('allocates nothing inside a .hot.ts function, so the frame loop makes no garbage', () => {
    const offences = Object.entries(hotModules).flatMap(([name, text]) => allocationOffences(name, String(text)))
    expect(offences).toEqual([])
  })
})
