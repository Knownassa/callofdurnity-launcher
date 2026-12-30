const test = require('node:test')
const assert = require('node:assert/strict')
const { destination, invite, position } = require('./app/policy')
test('only the game origin stays inside', () => {
  assert.equal(destination('https://callofdurniti.com/?room=AB'), 'game')
  for (const url of ['https://play.callofdurniti.com', 'https://callofdurniti.com.evil.org', 'http://callofdurniti.com', 'https://callofdurniti.com:8443'])
    assert.equal(destination(url), 'browser')
  for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'https://x@y.org', 'data:text/plain,x', 'invalid'])
    assert.equal(destination(url), 'deny')
})
test('room codes', () => {
  assert.equal(invite('abc123'), 'https://callofdurniti.com/?room=ABC123')
  for (const code of ['', '1234567', 'a&b', '../']) assert.equal(invite(code), '')
})
test('button stays visible', () => {
  assert.deepEqual(position(-1, 2, 800, 600), {x: 0, y: 548})
  assert.deepEqual(position(.5, .5, 852, 652), {x: 400, y: 300})
})
