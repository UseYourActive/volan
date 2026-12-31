# Contracts

- `offered/<name>-v<n>/openapi.yaml`: what this service offers. Change it first, then the code. A change that breaks clients gets a new folder with the next version, and both live until nobody uses the old one.
- `offered/events/README.md`: the events this service sends.
- `used/<name>-v<n>/openapi.yaml`: a copy of what we use from others. It belongs to them; copy it again when they change it.

The build makes the interfaces and data classes. The same interface is implemented by our Resource and extended by the client of another system.
