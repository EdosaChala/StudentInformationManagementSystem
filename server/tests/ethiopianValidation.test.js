const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeEthiopianMobile,
  isValidEthiopianMobile,
  normalizeEthiopianContactPhone,
  isValidEthiopianContactPhone,
  normalizeFAN,
  isValidFAN,
} = require("../utils/ethiopianValidation");

test("accepts and normalizes valid Ethiopian mobile numbers", () => {
  const validNumbers = [
    ["0911234567", "+251911234567"],
    ["0711234567", "+251711234567"],
    ["+251911234567", "+251911234567"],
    ["+251711234567", "+251711234567"],
    ["09 11 234 567", "+251911234567"],
    ["+251 911 234 567", "+251911234567"],
  ];
  for (const [input, expected] of validNumbers) {
    assert.equal(normalizeEthiopianMobile(input), expected);
    assert.equal(isValidEthiopianMobile(input), true);
  }
});

test("rejects invalid Ethiopian mobile prefixes and lengths", () => {
  for (const input of [
    "091123456",
    "09112345678",
    "0611234567",
    "+2510911234567",
    "+251611234567",
    "1234567890",
  ]) {
    assert.equal(normalizeEthiopianMobile(input), null, input);
    assert.equal(isValidEthiopianMobile(input), false, input);
  }
});

test("accepts Ethiopian office contact numbers including landlines", () => {
  assert.equal(normalizeEthiopianContactPhone("0111234567"), "+251111234567");
  assert.equal(normalizeEthiopianContactPhone("+251 11 123 4567"), "+251111234567");
  assert.equal(normalizeEthiopianContactPhone("0911234567"), "+251911234567");
  assert.equal(isValidEthiopianContactPhone("0111234567"), true);
});

test("rejects office contact numbers with invalid Ethiopian lengths", () => {
  assert.equal(normalizeEthiopianContactPhone("011123456"), null);
  assert.equal(normalizeEthiopianContactPhone("+2511112345678"), null);
  assert.equal(isValidEthiopianContactPhone("555"), false);
});

test("accepts only 12-digit FAN values", () => {
  assert.equal(normalizeFAN("123456789012"), "123456789012");
  assert.equal(isValidFAN("123456789012"), true);
  for (const input of ["12345678901", "1234567890123", "12345678901A", "1234 5678 9012", ""]) {
    assert.equal(normalizeFAN(input), null, input);
    assert.equal(isValidFAN(input), false, input);
  }
});
