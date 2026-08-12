export const notFound = (req, res) =>
    res
        .status(404)
        .json({
            message: `Route not found: ${req.method} ${req.originalUrl}`
        });

export function errorHandler(
    err,
    req,
    res,
    next
) {
    console.error(err);

    if (err.name === 'ZodError') {
        return res
            .status(422)
            .json({
                message: 'Validation failed',
                errors: err.flatten()
            });
    }

    if (err.code === 'ER_DUP_ENTRY') {
        return res
            .status(409)
            .json({
                message:
                    'A record with that value already exists'
            });
    }

    res
        .status(err.status || 500)
        .json({
            message: err.expose
                ? err.message
                : 'Internal server error'
        });
}