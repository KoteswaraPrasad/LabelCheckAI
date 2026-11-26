
import cloudinary from "../config/cloudinary.js";

export const uploadImageToCloudinary = (file, assessmentId) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: `labelcheck-ai/assessments/${assessmentId}`,
                resource_type: "image"
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve(result);
            }
        );

        stream.end(file.buffer);
    });
};

export const deleteImageFromCloudinary = async (publicId) => {
    return cloudinary.uploader.destroy(publicId, {
        resource_type: "image"
    });
};
