const { Stack } = require('aws-cdk-lib');
const { Bucket, BucketAccessControl } = require('aws-cdk-lib/aws-s3');
const { Distribution, Function, FunctionCode, FunctionEventType, ViewerProtocolPolicy, FunctionRuntime, ResponseHeadersPolicy } = require('aws-cdk-lib/aws-cloudfront');
const { S3BucketOrigin } = require('aws-cdk-lib/aws-cloudfront-origins');

class CdkStack extends Stack {
    /**
     *
     * @param {Construct} scope
     * @param {string} id
     * @param {StackProps=} props
     */
    constructor(scope, id, props) {
        super(scope, id, props);

        // Response Headers Policy with CSP
        const responseHeadersPolicy = new ResponseHeadersPolicy(this, 'MyResponseHeadersPolicy', {
            responseHeadersPolicyName: 'AddCSPHeader',
            comment: 'Add Content-Security-Policy header to block framing',
            securityHeadersBehavior: {
                contentSecurityPolicy: {
                    contentSecurityPolicy: "frame-ancestors 'none'",
                    override: true,
                },
            },
        });

        const websiteBucket = new Bucket(this, 'WebsiteBucket', {
            accessControl: BucketAccessControl.PRIVATE,
        });

        let cloudfrontFunction = new Function(this, 'WebsiteCloudfrontFunction', {
            runtime: FunctionRuntime.JS_2_0,
            code: FunctionCode.fromInline(`
                function handler(event) {
                    var request = event.request;
                    var clientIp = event.viewer.ip;
                
                    // Define allowed IPs
                    var allowedIps = ["119.2.101.250"];
                
                    // Check if client IP is allowed
                    if (allowedIps.indexOf(clientIp) !== -1) {
                        return request;
                    }
                
                    return {
                        statusCode: 403,
                        statusDescription: "Forbidden",
                        headers: {
                            "content-type": { value: "text/plain" }
                        },
                        body: "Access denied."
                    };
                }
            `),
        });

        let distributionParams = {
            defaultRootObject: 'index.html',
            defaultBehavior: {
                origin: new S3BucketOrigin(websiteBucket),
                viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                responseHeadersPolicy: responseHeadersPolicy,
                functionAssociations: [{
                    function: cloudfrontFunction,
                    eventType: FunctionEventType.VIEWER_REQUEST,
                }],
            },
        };
        const distribution = new Distribution(this, 'WebsiteDistribution',
            distributionParams);
    }
}

module.exports = { CdkStack }
