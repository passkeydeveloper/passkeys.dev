#!/usr/bin/env node
// Validates data files against their JSON schemas, plus cross-reference
// checks that JSON Schema cannot express. Run from the repository root
// (the pre-commit hook does this): `npm run validate:data`.

import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'

const files = [
  {
    data: 'data/cm-algos.json',
    schema: 'schemas/cm-algos.schema.json',
    check: checkCredentialManagerAlgorithms
  }
]

function readJson (path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (err) {
    throw new Error(`${path}: ${err.message}`)
  }
}

function checkCredentialManagerAlgorithms (data) {
  const errors = []
  const footnoteIds = new Set()
  for (const { id } of data.footnotes ?? []) {
    if (footnoteIds.has(id)) errors.push(`footnote id "${id}" is defined more than once`)
    footnoteIds.add(id)
  }

  // A manager may have several rows when support differs by platform (e.g. iOS vs the rest),
  // but the same name + architecture must not appear twice.
  const seen = new Set()
  const used = new Set()
  for (const manager of data.managers) {
    for (const arch of manager.architectures) {
      const key = `${manager.name}\u0000${arch}`
      if (seen.has(key)) errors.push(`manager "${manager.name}" lists architecture "${arch}" in more than one entry`)
      seen.add(key)
    }
    for (const [alg, support] of Object.entries(manager.algorithms)) {
      for (const note of support.notes ?? []) {
        used.add(note)
        if (!footnoteIds.has(note)) {
          errors.push(`${manager.name} / ${alg}: footnote "${note}" is not defined in "footnotes"`)
        }
      }
    }
  }

  for (const id of footnoteIds) {
    if (!used.has(id)) errors.push(`footnote "${id}" is defined but never referenced`)
  }
  return errors
}

const ajv = new Ajv2020({ allErrors: true })
let failed = false

for (const { data: dataPath, schema: schemaPath, check } of files) {
  let errors
  try {
    const validate = ajv.compile(readJson(schemaPath))
    const data = readJson(dataPath)
    if (validate(data)) {
      errors = check ? check(data) : []
    } else {
      errors = validate.errors.map(e => {
        const detail = e.params?.allowedValues
          ? `${e.message}: ${e.params.allowedValues.join(', ')}`
          : e.params?.additionalProperty
            ? `${e.message}: "${e.params.additionalProperty}"`
            : e.message
        return `${e.instancePath || '/'} ${detail}`
      })
    }
  } catch (err) {
    errors = [err.message]
  }

  if (errors.length) {
    failed = true
    console.error(`✗ ${dataPath}`)
    for (const msg of errors) console.error(`    ${msg}`)
  } else {
    console.log(`✓ ${dataPath}`)
  }
}

process.exit(failed ? 1 : 0)
