// Lets a script import the game's own modules, which leave out file extensions.
import { registerHooks } from 'node:module'

const bare = /^\.\.?\/|^@babylonjs\/\w+\//, known = /\.(?:ts|js|mjs|json)$/
registerHooks({ resolve: (path, context, next) => next(!bare.test(path) || known.test(path) ? path : path + (path.startsWith('.') ? '.ts' : '.js'), context) })
