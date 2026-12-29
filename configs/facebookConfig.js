import dotenv from "dotenv";
dotenv.config();
import axios from "axios";
import chalk from "chalk";

const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
const page_id = process.env.FACEBOOK_PAGE_ID;

const isFacebookConfigured = () => Boolean(accessToken && page_id);

const handlePostContentToFacebook = async (contentToPost) => {
  if (!accessToken || !page_id) {
    throw new Error("Facebook credentials are missing in .env");
  }

  try {
    const response = await axios.post(
      `https://graph.facebook.com/v19.0/${page_id}/feed`,
      { message: contentToPost },
      { params: { access_token: accessToken }, timeout: 15000 }
    );
    console.log(
      `${chalk.bgBlue.bold("Posted successfully to facebook:")}`,
      response.data
    );
    return response.data;
  } catch (error) {
    console.log(
      `${chalk.bgBlue.bold("Error occurred while posting to facebook:")}`,
      error.response?.data || error.message
    );
    throw error;
  }
};

export { handlePostContentToFacebook, isFacebookConfigured };
