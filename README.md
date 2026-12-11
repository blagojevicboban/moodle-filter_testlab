# TestLab filter for Moodle (filter_testlab)

TestLab turns an exercise embedded in any Moodle text into a software testing laboratory in the browser: designing test
cases, code coverage and mutation testing, JavaScript unit testing, testing web applications and web services, load
testing and test documents. It follows the Software testing subject of the Serbian secondary school curriculum for IT
technicians (Prosvetni glasnik 12/2024). Tools are simulated, with no vendor names or looks.

TestLab is a family of three plugins: `filter_testlab` (this one: the laboratory), `tiny_testlab` (a TinyMCE button
that inserts exercises) and `qtype_testlab` (quiz questions graded on the server).

**Status: 0.1.0 alpha.** The skeleton: the `testlab-v1` format, the integer arithmetic and random generator, a trial of
the test framework and a read-only view of an exercise. There is nothing to solve yet.

## Use

```html
<div class="testlab-embed" data-testlab="1" data-preset="design-discount"></div>
```

or with a scenario of your own in `data-config` (JSON, format in [docs/SEMANTICS.md](docs/SEMANTICS.md)).

## Install

Moodle 4.5 to 5.3, PHP 8.2 or later (64-bit). Put the plugin in `filter/testlab`, run the upgrade and switch the filter
on in *Site administration > Plugins > Filters > Manage filters*.

## Development

```bash
node --import ./tests/register.mjs --test tests/unit/*.test.mjs
node tests/fixtures/make-fixed-vectors.mjs    # after a change of the arithmetic or the generator
node tests/fixtures/make-schema-vectors.mjs   # after a change of the format
```

The two vector files are copied to `qtype_testlab`, whose PHPUnit tests run the same cases.

## License

GNU GPL v3 or later.
