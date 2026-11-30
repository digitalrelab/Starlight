const MAX_IMAGE_MB = 50;

export const IMAGE_TOO_LARGE = `Images can’t be larger than ${MAX_IMAGE_MB} MB.`;

export const isWithinImageLimit = ({ size }: Pick<Blob, "size">) => size <= MAX_IMAGE_MB * 1024 ** 2;
