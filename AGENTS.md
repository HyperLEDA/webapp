## Development

If you need to check the interface with browser use, make sure to start local backend if it isn't already started, otherwise most pages will error out.

### Running checks

To check the code against static checks, run:

```shell
make check
```

Sometimes errors this command produces (such as import sorting) can be fixed automatically using:

```shell
make fix
```

If the check command fails, make sure to always run the fix command first prior to trying to fix changes yourself.

### File changes

When moving files as part of a refactor of any kind prefer using `git mv` whenver possible instead of removing + adding.
